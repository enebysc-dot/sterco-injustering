import { writeFile, mkdir } from "node:fs/promises";

const lines = [
  "INJUSTERINGSPROTOKOLL",
  "TD-1 Sovrum 1 Tilluft 8 l/s",
  "TD-2 Sovrum 2 Tilluft 8 l/s",
  "FD-1 Kok Franluft 36 m3/h",
  "FD-2 Badrum Franluft 15 l/s",
  "F3 Tvattstuga Franluft 14 l/s",
];

const content = lines
  .map((line, i) => `BT /F1 14 Tf 50 ${740 - i * 24} Td (${line.replace(/[()\\]/g, "")}) Tj ET`)
  .join("\n");

const objects = [];
objects.push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n");
objects.push("2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n");
objects.push("3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n");
objects.push(`4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj\n`);
objects.push("5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n");

let pdf = "%PDF-1.4\n";
const offsets = [0];
for (const obj of objects) {
  offsets.push(pdf.length);
  pdf += obj;
}
const xref = pdf.length;
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (let i = 1; i <= objects.length; i++) {
  pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
}
pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

await mkdir("public/exempel", { recursive: true });
await writeFile("public/exempel/protokoll.pdf", pdf);
console.log("wrote public/exempel/protokoll.pdf");
