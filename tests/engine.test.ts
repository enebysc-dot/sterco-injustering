import assert from "node:assert/strict";
import test from "node:test";
import { fanTargetSpeed, guideStep1, kvot, measuredFlow, outsideGross } from "../src/lib/engine";
import { projectToCsv } from "../src/lib/export";
import { m3hToLs, parseProtocolText } from "../src/lib/parse";
import { createSampleProject, EXAMPLE_PROTOCOL_TEXT } from "../src/lib/sample";
import type { Don } from "../src/lib/types";

function don(partial: Partial<Don>): Don {
  return {
    id: "d",
    room: "Rum",
    designation: "TD-1",
    donType: "Tilluftsdon",
    qp: 10,
    method: "direct",
    qm: 8,
    dp: null,
    k: null,
    damper: "100 %",
    matmetod: "",
    note: "",
    status: "matt",
    isReference: false,
    ...partial,
  };
}

test("k-faktor räknar q_m = k * sqrt(dp)", () => {
  const value = measuredFlow(don({ method: "pressure", k: 2.4, dp: 25, qm: null }));
  assert.equal(value, 12);
});

test("kvot är q_m / q_p", () => {
  assert.equal(kvot(don({ qp: 8, qm: 6.4 })), 0.8);
});

test("m3/h delas med 3,6", () => {
  assert.equal(m3hToLs(36), 10);
});

test("exempelprotokoll tolkar rum, don och omräknat flöde", () => {
  const rows = parseProtocolText(EXAMPLE_PROTOCOL_TEXT);
  const kitchen = rows.find((row) => row.designation === "FD-1");
  assert.ok(kitchen);
  assert.equal(kitchen?.side, "franluft");
  assert.equal(kitchen?.room.includes("Kök") || kitchen?.raw.includes("Kök"), true);
  assert.equal(kitchen?.qp, 10);
  assert.equal(kitchen?.sourceUnit, "m3/h");
  const supply = rows.find((row) => row.designation === "TD-1");
  assert.equal(supply?.qp, 8);
  assert.equal(supply?.side, "tilluft");
  assert.equal(supply?.room, "Sovrum 1");
  const hall = rows.find((row) => row.designation === "T8");
  assert.equal(hall?.room, "Hall");
  assert.equal(hall?.stam, "T2");
  const dense = parseProtocolText("TD-1 Sovrum 1 Tilluft 8 l/s TD-2 Sovrum 2 Tilluft 8 l/s FD-1 Kök Frånluft 36 m3/h");
  assert.equal(dense.length, 3);
  assert.equal(dense[2]?.qp, 10);
});

test("steg 1 börjar i gren med lägst kvot och pekar ut målflöde", () => {
  const project = createSampleProject();
  const guide = guideStep1(project.tilluft);
  assert.ok(guide);
  assert.equal(guide?.gren.name, "T1-G1 Sovrum");
  assert.equal(guide?.index?.designation, "TD-1");
  assert.equal(guide?.reference?.designation, "TD-3");
  assert.equal(guide?.action, "throttle-reference");
  assert.ok(guide?.targetFlow != null);
  assert.ok(Math.abs((guide?.targetFlow ?? 0) - 0.8 * 6) < 0.05);
});

test("don utanför ±20 % flaggas", () => {
  assert.equal(outsideGross(don({ qp: 10, qm: 12.8 })), true);
  assert.equal(outsideGross(don({ qp: 10, qm: 11 })), false);
});

test("fläktvarvtal följer n2 = n1 * qmål / qnu", () => {
  assert.equal(fanTargetSpeed(50, 80, 100), 62.5);
});

test("csv har BOM och semikolon", () => {
  const csv = projectToCsv(createSampleProject());
  assert.equal(csv.startsWith("\uFEFF"), true);
  assert.equal(csv.includes("qp_l/s;"), true);
  assert.equal(csv.includes("Donöppning"), true);
  assert.equal(csv.includes("Spjälläge"), false);
  assert.equal(csv.includes("TD-1"), true);
});
