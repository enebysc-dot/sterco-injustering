import { detectLabelBoxes } from "./boxes";
import { cadLabelsToRows, clusterRooms, looksLikeCadDrawing, looksLikeProtocol, parseCadItems, parseCadLabel, type SpatialItem } from "./cad";
import { parseProtocolText } from "./parse";
import type { ImportRow } from "./types";

export interface PdfImportResult {
  text: string;
  scannedPages: number;
  rows: ImportRow[];
  kind: "protokoll" | "cad" | "ocr";
}

async function loadPdf(file: Blob) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const data = new Uint8Array(await file.arrayBuffer());
  return pdfjs.getDocument({ data }).promise;
}

async function createOcrWorker() {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("swe+eng", 1, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core",
    langPath: "/tessdata",
    gzip: true,
  });
  return worker;
}

export async function recognizeImage(image: Blob | string): Promise<string> {
  const worker = await createOcrWorker();
  try {
    const result = await worker.recognize(image);
    return result.data.text ?? "";
  } finally {
    await worker.terminate();
  }
}

function pageTextFromItems(items: SpatialItem[]): string {
  const rows: { y: number; parts: SpatialItem[] }[] = [];
  for (const item of items) {
    let row = rows.find((candidate) => Math.abs(candidate.y - item.y) < 3);
    if (!row) {
      row = { y: item.y, parts: [] };
      rows.push(row);
    }
    row.parts.push(item);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows
    .map((row) => row.parts.sort((a, b) => a.x - b.x).map((part) => part.str).join(" "))
    .join("\n")
    .trim();
}

async function renderPage(page: { getViewport: (opts: { scale: number }) => { width: number; height: number }; render: (opts: never) => { promise: Promise<void> } } | { getViewport: (opts: { scale: number }) => unknown; render: (opts: never) => { promise: Promise<void> } }, scale: number) {
  const viewport = page.getViewport({ scale }) as { width: number; height: number };
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas saknas");
  await page.render({ canvasContext: ctx, viewport, canvas } as never).promise;
  return { canvas, ctx, viewport };
}

function cropCanvas(source: HTMLCanvasElement, x: number, y: number, w: number, h: number, scale = 3): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function extractCadPage(
  page: { getViewport: (opts: { scale: number }) => unknown; render: (opts: never) => { promise: Promise<void> } },
  pageNumber: number,
  worker: Awaited<ReturnType<typeof createOcrWorker>>,
  vectorItems: SpatialItem[],
): Promise<ImportRow[]> {
  const { canvas, ctx } = await renderPage(page, 3.1);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const boxes = detectLabelBoxes(image);
  const labels = [];

  await worker.setParameters({ tessedit_pageseg_mode: "6" as unknown as Tesseract.PSM });
  for (const box of boxes) {
    const pad = 3;
    const crop = cropCanvas(canvas, Math.max(0, box.x - pad), Math.max(0, box.y - pad), box.w + pad * 2, box.h + pad * 2, 3);
    const result = await worker.recognize(crop);
    const text = (result.data.text ?? "").replace(/\s+/g, " ").trim();
    const label = parseCadLabel(text, {
      x: box.x + box.w / 2,
      y: box.y + box.h / 2,
      page: pageNumber,
      conf: result.data.confidence ?? 60,
    });
    if (label) labels.push(label);
  }

  await worker.setParameters({ tessedit_pageseg_mode: "11" as unknown as Tesseract.PSM });
  const roomItems: SpatialItem[] = [];
  const originX = canvas.width * 0.05;
  const originY = canvas.height * 0.08;
  const areaW = canvas.width * 0.74;
  const areaH = canvas.height * 0.82;
  const tile = 900;
  const overlap = 120;
  for (let y = 0; y < areaH; y += tile - overlap) {
    for (let x = 0; x < areaW; x += tile - overlap) {
      const tw = Math.min(tile, areaW - x);
      const th = Math.min(tile, areaH - y);
      const roomCanvas = cropCanvas(canvas, originX + x, originY + y, tw, th, 1.6);
      const roomResult = await worker.recognize(roomCanvas, {}, { text: true, blocks: true });
      for (const block of roomResult.data.blocks ?? []) {
        for (const paragraph of block.paragraphs) {
          for (const line of paragraph.lines) {
            for (const word of line.words) {
              roomItems.push({
                str: word.text,
                x: originX + x + word.bbox.x0 / 1.6,
                y: originY + y + word.bbox.y0 / 1.6,
                w: (word.bbox.x1 - word.bbox.x0) / 1.6,
                h: (word.bbox.y1 - word.bbox.y0) / 1.6,
                page: pageNumber,
                conf: word.confidence,
              });
            }
          }
        }
      }
    }
  }

  const vectorRows = parseCadItems(vectorItems);
  const rooms = clusterRooms([...roomItems, ...vectorItems]);
  const boxRows = cadLabelsToRows(labels, rooms);
  const merged = [...boxRows];
  for (const row of vectorRows) {
    if (!merged.some((other) => other.designation === row.designation && other.page === row.page && other.room === row.room && other.qp === row.qp)) {
      merged.push(row);
    }
  }
  return merged;
}

export async function extractPdfImport(
  file: Blob,
  onProgress?: (message: string) => void,
): Promise<PdfImportResult> {
  const doc = await loadPdf(file);
  const maxPages = Math.min(doc.numPages, 12);
  const pageTexts: string[] = [];
  const vectorByPage: SpatialItem[][] = [];
  let scannedPages = 0;
  let firstSize = { width: 0, height: 0 };

  for (let i = 1; i <= maxPages; i++) {
    onProgress?.(`Läser PDF-sida ${i}/${maxPages}…`);
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    if (i === 1) firstSize = { width: viewport.width, height: viewport.height };
    const content = await page.getTextContent();
    const items: SpatialItem[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      items.push({
        str: item.str,
        x: item.transform[4] ?? 0,
        y: item.transform[5] ?? 0,
        w: item.width ?? 0,
        h: item.height ?? 0,
        page: i,
      });
    }
    vectorByPage.push(items);
    pageTexts.push(pageTextFromItems(items));
  }

  const text = pageTexts.join("\n");
  const cad = looksLikeCadDrawing(text, firstSize.width, firstSize.height);
  if (!cad && (looksLikeProtocol(text) || text.length > 20)) {
    return { text, scannedPages: 0, rows: parseProtocolText(text).map((row) => ({ ...row, source: "protokoll" })), kind: "protokoll" };
  }

  if (!cad && text.length <= 20) {
    const worker = await createOcrWorker();
    const pages: string[] = [];
    try {
      for (let i = 1; i <= maxPages; i++) {
        onProgress?.(`OCR av skannad sida ${i}/${maxPages}…`);
        const page = await doc.getPage(i);
        const { canvas } = await renderPage(page, 2);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!blob) continue;
        const result = await worker.recognize(blob);
        pages.push(result.data.text ?? "");
        scannedPages += 1;
      }
    } finally {
      await worker.terminate();
    }
    const ocrText = pages.join("\n");
    return {
      text: ocrText,
      scannedPages,
      rows: parseProtocolText(ocrText).map((row) => ({ ...row, source: "ocr" as const })),
      kind: "ocr",
    };
  }

  const worker = await createOcrWorker();
  const rows: ImportRow[] = [];
  try {
    for (let i = 1; i <= maxPages; i++) {
      onProgress?.(`Tolkar CAD-ritning, sida ${i}/${maxPages}…`);
      const page = await doc.getPage(i);
      const pageRows = await extractCadPage(page, i, worker, vectorByPage[i - 1] ?? []);
      rows.push(...pageRows);
      scannedPages += 1;
    }
  } finally {
    await worker.terminate();
  }

  return { text, scannedPages, rows, kind: "cad" };
}

export async function extractPdfText(file: Blob): Promise<{ text: string; scannedPages: number }> {
  const result = await extractPdfImport(file);
  return { text: result.rows.length ? result.rows.map((row) => `${row.designation} ${row.room} ${row.qp ?? ""} l/s`).join("\n") : result.text, scannedPages: result.scannedPages };
}

export function protocolImageDataUrl(text: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#111111";
  ctx.font = "28px sans-serif";
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    ctx.fillText(line.replace(/\t/g, "   "), 48, 70 + i * 42);
  });
  return canvas.toDataURL("image/png");
}
