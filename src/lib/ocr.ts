export async function recognizeImage(image: Blob | string): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("swe+eng", 1, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core",
    langPath: "/tessdata",
    gzip: true,
  });
  try {
    const result = await worker.recognize(image);
    return result.data.text ?? "";
  } finally {
    await worker.terminate();
  }
}

export async function extractPdfText(file: Blob): Promise<{ text: string; scannedPages: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];
  let scannedPages = 0;
  const maxPages = Math.min(doc.numPages, 12);
  for (let i = 1; i <= maxPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const rows: { y: number; parts: { x: number; str: string }[] }[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const x = item.transform[4] ?? 0;
      const y = Math.round(item.transform[5] ?? 0);
      let row = rows.find((candidate) => Math.abs(candidate.y - y) < 3);
      if (!row) {
        row = { y, parts: [] };
        rows.push(row);
      }
      row.parts.push({ x, str: item.str });
    }
    rows.sort((a, b) => b.y - a.y);
    const text = rows
      .map((row) => row.parts.sort((a, b) => a.x - b.x).map((part) => part.str).join(" "))
      .join("\n")
      .trim();
    if (text.length > 20) {
      pages.push(text);
      continue;
    }
    scannedPages += 1;
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) pages.push(await recognizeImage(blob));
  }
  return { text: pages.join("\n"), scannedPages };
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
