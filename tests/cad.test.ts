import assert from "node:assert/strict";
import test from "node:test";
import { detectLabelBoxes } from "../src/lib/boxes";
import { cadLabelsToRows, looksLikeCadDrawing, parseCadFlow, parseCadItems, parseCadLabel } from "../src/lib/cad";
import { parseProtocolText } from "../src/lib/parse";
import { EXAMPLE_PROTOCOL_TEXT } from "../src/lib/sample";

test("CAD-flöden tolkar ritningsnotation", () => {
  assert.equal(parseCadFlow("FD41-125 -/15").qp, 15);
  assert.equal(parseCadFlow("TD24-100 10/-").qp, 10);
  assert.equal(parseCadFlow("TBA-120-16-3-06-0 11-30/-").qp, 30);
  assert.equal(parseCadFlow("FD31-500x150-250 35-88/20-160").qp, 160);
  assert.equal(parseCadFlow("FD31-400x200-250 -/20-124").qp, 124);
  assert.equal(parseCadFlow("FD42-160 ~/30").qp, 30);
  assert.equal(parseCadFlow("FD31-400x200-250 -/20-1693").qp, 169);
  assert.equal(parseCadFlow("FD41-125 -/1S").qp, 15);
  assert.equal(parseCadLabel("FD4 1-100 -/10", { x: 0, y: 0, page: 1 })?.designation, "FD41-100");
  assert.equal(parseCadLabel("ÖD21-300--F10", { x: 0, y: 0, page: 1 })?.designation, "ÖD21-300");
  assert.equal(parseCadLabel("TD2 20/-", { x: 0, y: 0, page: 1 }), null);
  assert.equal(parseCadLabel("FD3 -/9-209", { x: 0, y: 0, page: 1 }), null);
});

test("CAD-beteckningar skiljer don från kanaler och spjäll", () => {
  const supply = parseCadLabel("TD24-160 34/-", { x: 10, y: 10, page: 1, conf: 90 });
  const extract = parseCadLabel("0D21-500 -/15", { x: 20, y: 20, page: 1, conf: 88 });
  const baffle = parseCadLabel("3xTBA-120-16-3-06-0 50-135/-", { x: 30, y: 30, page: 1, conf: 91 });
  assert.equal(supply?.side, "tilluft");
  assert.equal(supply?.qp, 34);
  assert.equal(extract?.designation, "ÖD21-500");
  assert.equal(extract?.donType, "Överluftsdon");
  assert.equal(baffle?.side, "tilluft");
  assert.equal(baffle?.qp, 135);
  assert.equal(parseCadLabel("T1-160-V30", { x: 0, y: 0, page: 1 }), null);
  assert.equal(parseCadLabel("SP21-125 (15)", { x: 0, y: 0, page: 1 }), null);
  assert.equal(parseCadLabel("LD21-125/500", { x: 0, y: 0, page: 1 }), null);
  assert.equal(parseCadLabel("CL 3250", { x: 0, y: 0, page: 1 }), null);
});

test("spatial clustering kopplar rum till närmaste don", () => {
  const rows = parseCadItems([
    { str: "FD41-125", x: 100, y: 100, w: 50, h: 10, page: 1 },
    { str: "-/15", x: 100, y: 114, w: 30, h: 10, page: 1 },
    { str: "P0007", x: 130, y: 90, w: 30, h: 10, page: 1 },
    { str: "P2112", x: 400, y: 400, w: 30, h: 10, page: 1 },
    { str: "STÄD", x: 130, y: 104, w: 28, h: 10, page: 1 },
    { str: "T1-125-V30", x: 40, y: 40, w: 40, h: 10, page: 1 },
    { str: "SP21-125", x: 200, y: 200, w: 40, h: 10, page: 1 },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.designation, "FD41-125");
  assert.equal(rows[0]?.qp, 15);
  assert.equal(rows[0]?.room.includes("P0007"), true);
  assert.equal(rows[0]?.source, "cad");
});

test("protokollimport fungerar fortfarande", () => {
  const rows = parseProtocolText(EXAMPLE_PROTOCOL_TEXT);
  assert.equal(rows.find((row) => row.designation === "TD-1")?.qp, 8);
  assert.equal(rows.find((row) => row.designation === "FD-1")?.sourceUnit, "m3/h");
  assert.equal(looksLikeCadDrawing("FÖRKLARINGAR PLANRITNING LUFTBEHANDLING", 1190, 842), true);
});

test("rektangeldetektering hittar donrutor", () => {
  const width = 80;
  const height = 50;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const paint = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    data[i] = 0;
    data[i + 1] = 0;
    data[i + 2] = 0;
  };
  for (let x = 10; x <= 60; x++) {
    paint(x, 8);
    paint(x, 32);
  }
  for (let y = 8; y <= 32; y++) {
    paint(10, y);
    paint(60, y);
  }
  const boxes = detectLabelBoxes({ width, height, data }, 1);
  assert.equal(boxes.length >= 1, true);
  assert.equal(boxes[0]?.w >= 40, true);
});

test("CAD-rader får källa och dontyp", () => {
  const rows = cadLabelsToRows(
    [
      {
        designation: "TD24-160",
        donType: "Tilluftsdon",
        side: "tilluft",
        qp: 34,
        sourceFlow: 34,
        flowNote: "34/-",
        raw: "TD24-160 34/-",
        x: 10,
        y: 10,
        page: 2,
        conf: 90,
      },
    ],
    [],
  );
  assert.equal(rows[0]?.source, "cad");
  assert.equal(rows[0]?.donType, "Tilluftsdon");
});
