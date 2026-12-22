import assert from "node:assert/strict";
import test from "node:test";
import { defaultMatmetod, normalizeProject } from "../src/lib/normalize";
import { projectToReqsCsv, projectToReqsJson, REQS_METHOD_CODES, reqsRows, reqsTableTsv } from "../src/lib/reqs";
import { createSampleProject } from "../src/lib/sample";

test("tom mätmetod blir ST1 för tilluft och ET2 för frånluft", () => {
  assert.equal(defaultMatmetod("tilluft", ""), "ST1");
  assert.equal(defaultMatmetod("franluft", ""), "ET2");
  assert.equal(defaultMatmetod("tilluft", "ID3"), "ID3");
});

test("alla 14 REQS-mätmetoder finns tillgängliga", () => {
  assert.deepEqual(REQS_METHOD_CODES, ["ST1", "ST2", "ST3", "ET1", "ET2", "ET3", "ID1", "ID2", "ID3", "ID4", "IN1", "IN2", "EX1", "B1"]);
});

test("REQS-rader får metadata, standardmetod och uppmätta flöden", () => {
  const project = createSampleProject();
  const rows = reqsRows(project);
  assert.equal(rows.length, 17);
  assert.equal(rows[0]?.aggregat, "FTX01");
  assert.equal(rows.find((row) => row.don === "TD-1")?.matmetod, "ST1");
  assert.equal(rows.find((row) => row.don === "FD-1")?.matmetod, "ET2");
  assert.equal(rows.find((row) => row.don === "TD-1")?.uppmatt_ls, 6.4);
  assert.equal(rows.find((row) => row.don === "TD-4")?.uppmatt_ls, 12);
});

test("REQS JSON innehåller projektmetadata och donrader", () => {
  const json = JSON.parse(projectToReqsJson(createSampleProject())) as {
    objekt: string;
    fastighet: string;
    aggregat: string;
    don: { don: string; matmetod: string }[];
  };
  assert.equal(json.objekt.includes("Exempel"), true);
  assert.equal(json.fastighet, "Exempel 1:12");
  assert.equal(json.aggregat, "FTX01");
  assert.equal(json.don.length, 17);
  assert.equal(json.don[0]?.matmetod, "ST1");
});

test("REQS CSV har BOM och begärda kolumner", () => {
  const csv = projectToReqsCsv(createSampleProject());
  assert.equal(csv.startsWith("\uFEFF"), true);
  assert.equal(csv.includes("System;Aggregat;Rum;Don;Typ;Mätmetod;Projekterat (l/s);Uppmätt (l/s);Avvikelse (%);Donöppning;Kommentar"), true);
  assert.equal(csv.includes("FTX01"), true);
  assert.equal(csv.includes("ST1"), true);
  assert.equal(csv.includes("ET2"), true);
});

test("REQS-snabbvy kan kopieras som tabbseparerad tabell", () => {
  const tsv = reqsTableTsv(createSampleProject());
  assert.equal(tsv.startsWith("Rum\tDon\tTyp\tMätmetod\tProjekterat l/s\tUppmätt l/s"), true);
  assert.equal(tsv.includes("Sovrum 1\tTD-1\tTilluft\tST1"), true);
});

test("äldre projekt utan nya fält normaliseras", () => {
  const project = { ...createSampleProject(), sample: false };
  const legacy = { ...project, fastighet: undefined, aggregatBeteckning: undefined } as unknown as typeof project;
  legacy.tilluft.stammar[0].grenar[0].don[0] = { ...legacy.tilluft.stammar[0].grenar[0].don[0], matmetod: undefined as unknown as string };
  const normalized = normalizeProject(legacy);
  assert.equal(normalized.fastighet, "");
  assert.equal(normalized.aggregatBeteckning, "");
  assert.equal(normalized.tilluft.stammar[0].grenar[0].don[0].matmetod, "");
});
