"use client";

import { useState } from "react";
import { emptyDon } from "@/lib/factory";
import { formatNumber, newId, parseSvNumber } from "@/lib/format";
import { extractPdfText, protocolImageDataUrl, recognizeImage } from "@/lib/ocr";
import { parseProtocolText } from "@/lib/parse";
import { EXAMPLE_PROTOCOL_TEXT } from "@/lib/sample";
import type { AirSide, ImportRow, Project } from "@/lib/types";
import { cloneProject } from "./project-utils";

export function ScannerView({
  project,
  onChange,
}: {
  project: Project;
  onChange: (project: Project) => void;
}) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [status, setStatus] = useState("");
  const [bulkStam, setBulkStam] = useState("");
  const [bulkGren, setBulkGren] = useState("");
  const [bulkSide, setBulkSide] = useState<AirSide | "">("");

  function applyText(next: string) {
    setText(next);
    setRows(parseProtocolText(next));
  }

  async function onPdf(file: File) {
    setStatus("Läser PDF…");
    try {
      const result = await extractPdfText(file);
      applyText(result.text);
      setStatus(result.scannedPages ? `PDF läst. ${result.scannedPages} sidor tolkades med OCR.` : "PDF läst.");
    } catch {
      setStatus("Kunde inte läsa PDF-filen.");
    }
  }

  async function onImage(file: File) {
    setStatus("Kör OCR på bilden…");
    try {
      const ocr = await recognizeImage(file);
      applyText(ocr);
      setStatus("OCR klar. Kontrollera raderna innan import.");
    } catch {
      setStatus("OCR misslyckades. Prova en skarpare bild eller klistra in text.");
    }
  }

  async function tryExample() {
    setStatus("Skapar exempelbild och kör OCR…");
    applyText(EXAMPLE_PROTOCOL_TEXT);
    const url = protocolImageDataUrl(EXAMPLE_PROTOCOL_TEXT);
    try {
      const ocr = await recognizeImage(url);
      setStatus(`Exempelprotokollet är inläst. OCR-text: ${ocr.slice(0, 80)}…`);
    } catch {
      setStatus("Exempeltexten är inläst. OCR kunde inte startas, men tabellen är ifylld från texten.");
    }
  }

  function updateRow(id: string, patch: Partial<ImportRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function importRows() {
    const next = cloneProject(project);
    for (const row of rows) {
      if (row.qp == null || row.qp <= 0) continue;
      const side = row.side;
      const stamName = row.stam || "Importerad stam";
      const grenName = row.gren || "Importerad gren";
      let stam = next[side].stammar.find((s) => s.name === stamName || s.name.startsWith(stamName));
      if (!stam) {
        stam = { id: newId("stam"), name: stamName, damper: "Öppet", locked: false, grenar: [] };
        next[side].stammar.push(stam);
      }
      let gren = stam.grenar.find((g) => g.name === grenName || g.name.startsWith(grenName) || grenName.startsWith(g.name));
      if (!gren) {
        gren = { id: newId("gren"), name: grenName, hasDamper: true, damper: "Öppet", locked: false, don: [] };
        stam.grenar.push(gren);
      }
      gren.don.push(
        emptyDon({
          room: row.room,
          designation: row.designation || `D-${gren.don.length + 1}`,
          donType: side === "tilluft" ? "Tilluftsdon" : "Frånluftsdon",
          qp: row.qp,
          isReference: gren.don.length === 0,
        }),
      );
    }
    onChange(next);
    setStatus("Importerat till mätlistan.");
  }

  return (
    <div className="stack">
      <section className="card stack">
        <h2>Skanna / importera</h2>
        <p className="muted">Läs in ventilationsförteckning, gammalt protokoll eller inklistrad tabell. m³/h räknas om till l/s genom att dela med 3,6.</p>
        <label className="btn btn-primary btn-block">
          Ladda upp PDF
          <input hidden type="file" accept="application/pdf" onChange={(e) => { const file = e.target.files?.[0]; if (file) void onPdf(file); }} />
        </label>
        <label className="btn btn-block">
          Fota eller ladda upp bild
          <input hidden type="file" accept="image/*" capture="environment" onChange={(e) => { const file = e.target.files?.[0]; if (file) void onImage(file); }} />
        </label>
        <button className="btn btn-accent btn-block" onClick={() => void tryExample()}>Testa med exempelprotokoll</button>
        <button
          className="btn btn-block"
          onClick={() => {
            void fetch("/exempel/protokoll.pdf")
              .then((res) => res.blob())
              .then((blob) => onPdf(new File([blob], "protokoll.pdf", { type: "application/pdf" })));
          }}
        >
          Testa med exempel-PDF
        </button>
        <label className="field">
          <span>Klistra in text, CSV eller Excel-tabell</span>
          <textarea className="textarea" value={text} onChange={(e) => applyText(e.target.value)} placeholder="TD-1  Sovrum 1  Tilluft  8 l/s" />
        </label>
        {status ? <p className="banner banner-info">{status}</p> : null}
      </section>

      {rows.length ? (
        <section className="card stack">
          <h2>Granska före import</h2>
          <div className="two">
            <label className="field"><span>Sätt stam på alla</span><input className="input" value={bulkStam} onChange={(e) => setBulkStam(e.target.value)} /></label>
            <label className="field"><span>Sätt gren på alla</span><input className="input" value={bulkGren} onChange={(e) => setBulkGren(e.target.value)} /></label>
          </div>
          <div className="row">
            <button className="btn" onClick={() => setRows((current) => current.map((row) => ({ ...row, stam: bulkStam || row.stam, gren: bulkGren || row.gren, side: bulkSide || row.side })))}>Tillämpa på alla</button>
            <button className="tab" aria-pressed={bulkSide === "tilluft"} onClick={() => setBulkSide("tilluft")}>Tilluft</button>
            <button className="tab" aria-pressed={bulkSide === "franluft"} onClick={() => setBulkSide("franluft")}>Frånluft</button>
          </div>
          <div className="stack">
            {rows.map((row) => (
              <article key={row.id} className="review-card">
                <div className="spread">
                  <strong>{row.designation || "Okänt don"}</strong>
                  <span className="badge badge-i">{row.confidence === "hog" ? "Hög säkerhet" : row.confidence === "medel" ? "Medel" : "Låg säkerhet"}</span>
                </div>
                <label className="field"><span>Rumsnamn</span><input className="input" value={row.room} onChange={(e) => updateRow(row.id, { room: e.target.value })} /></label>
                <label className="field"><span>Donbeteckning</span><input className="input" value={row.designation} onChange={(e) => updateRow(row.id, { designation: e.target.value })} /></label>
                <label className="field">
                  <span>System</span>
                  <select className="select" value={row.side} onChange={(e) => updateRow(row.id, { side: e.target.value as AirSide })}>
                    <option value="tilluft">Tilluft</option>
                    <option value="franluft">Frånluft</option>
                  </select>
                </label>
                <div className="two">
                  <label className="field"><span>Stam</span><input className="input" value={row.stam} onChange={(e) => updateRow(row.id, { stam: e.target.value })} /></label>
                  <label className="field"><span>Gren</span><input className="input" value={row.gren} onChange={(e) => updateRow(row.id, { gren: e.target.value })} /></label>
                </div>
                <label className="field">
                  <span>Projekterat q_p (l/s)</span>
                  <input className="input" inputMode="decimal" value={row.qp == null ? "" : String(row.qp).replace(".", ",")} onChange={(e) => updateRow(row.id, { qp: parseSvNumber(e.target.value) })} />
                </label>
                {row.sourceUnit === "m3/h" ? <p className="banner banner-warn">{formatNumber(row.sourceFlow, 0)} m³/h omräknat till {formatNumber(row.qp, 1)} l/s</p> : null}
                <button className="btn" onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}>Ta bort rad</button>
              </article>
            ))}
          </div>
          <button className="btn btn-primary btn-block" onClick={importRows}>Importera till mätlista</button>
        </section>
      ) : null}
    </div>
  );
}
