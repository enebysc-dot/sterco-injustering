import { emptyFan } from "./factory";
import type { Don, Gren, Project, Stam } from "./types";

function don(
  id: string,
  designation: string,
  room: string,
  donType: string,
  qp: number,
  opts: Partial<Don> = {},
): Don {
  return {
    id,
    room,
    designation,
    donType,
    qp,
    method: "direct",
    qm: null,
    dp: null,
    k: null,
    damper: "100 %",
    matmetod: "",
    note: "",
    status: opts.qm != null || opts.dp != null ? "matt" : "omatt",
    isReference: false,
    ...opts,
  };
}

function gren(id: string, name: string, donList: Don[], hasDamper = true): Gren {
  const withRef = donList.map((d, i) => ({ ...d, isReference: i === donList.length - 1 }));
  return { id, name, hasDamper, damper: "Öppet", locked: false, don: withRef };
}

function stam(id: string, name: string, grenar: Gren[]): Stam {
  return { id, name, damper: "Öppet", locked: false, grenar };
}

export const SAMPLE_PROJECT_ID = "prj_exempel_ftx";

export function createSampleProject(): Project {
  return {
    id: SAMPLE_PROJECT_ID,
    name: "Villa / Brf Exempel – FTX Aggregat 1",
    address: "Exempelvägen 12, Stockholm",
    fastighet: "Exempel 1:12",
    client: "Brf Exempel",
    technician: "",
    cert: "",
    date: "2026-12-22",
    aggregat: "FTX Aggregat 1",
    aggregatBeteckning: "FTX01",
    rotatingHx: true,
    purgeEnabled: false,
    notes: "Exempelprojekt för proportionalitetsmetoden. Referensdon är satt till det yttersta donet på varje gren.",
    prep: {
      unitRunning: true,
      cleanFilters: true,
      allOpen: true,
      initialMeasured: false,
      toleranceChecked: false,
    },
    finalCheck: {
      allMeasured: false,
      indexOpen: false,
      dampersLocked: false,
      fanLogged: false,
      balanceOk: false,
    },
    workflowSide: "tilluft",
    workflowStep: 0,
    step2Mode: "2:1",
    tilluft: {
      fan: { ...emptyFan(), speed: 48, frequencyHz: 48, currentA: 1.8, signalPct: 72 },
      stammar: [
        stam("stam_t1", "T1 Övervåning", [
          gren("gren_t1g1", "T1-G1 Sovrum", [
            don("td1", "TD-1", "Sovrum 1", "Tilluftsdon", 8, { qm: 6.4 }),
            don("td2", "TD-2", "Sovrum 2", "Tilluftsdon", 8, { qm: 7.6 }),
            don("td3", "TD-3", "Sovrum 3", "Tilluftsdon", 6, { qm: 7.2 }),
          ]),
          gren("gren_t1g2", "T1-G2 Allrum", [
            don("td4", "TD-4", "Allrum", "Tilluftsdon", 12, {
              method: "pressure",
              k: 2.4,
              dp: 25,
              note: "q_m räknas som k·√Δp",
            }),
            don("td5", "TD-5", "Arbetsrum", "Tilluftsdon", 8, { qm: 9.2 }),
          ]),
        ]),
        stam("stam_t2", "T2 Bottenvåning", [
          gren("gren_t2g1", "T2-G1 Vardagsdel", [
            don("td6", "TD-6", "Vardagsrum", "Tilluftsdon", 15, { qm: 18.6 }),
            don("td7", "TD-7", "Matplats", "Tilluftsdon", 10, { qm: 12.8 }),
          ]),
          gren("gren_t2g2", "T2-G2 Hall", [
            don("td8", "TD-8", "Hall", "Tilluftsdon", 6, { qm: 5.7 }),
            don("td9", "TD-9", "Entré", "Tilluftsdon", 4),
          ]),
        ]),
      ],
    },
    franluft: {
      fan: { ...emptyFan(), speed: 46, frequencyHz: 46, currentA: 1.6, signalPct: 68 },
      stammar: [
        stam("stam_f1", "F1 Våtrum", [
          gren("gren_f1g1", "F1-G1 Kök och bad", [
            don("fd1", "FD-1", "Kök", "Frånluftsdon", 10, {
              method: "pressure",
              k: 2,
              dp: 22,
            }),
            don("fd2", "FD-2", "Badrum", "Frånluftsdon", 18, { qm: 16.2 }),
            don("fd3", "FD-3", "WC", "Frånluftsdon", 10, { qm: 11.2 }),
          ]),
          gren("gren_f1g2", "F1-G2 Tvätt", [
            don("fd4", "FD-4", "Tvättstuga", "Frånluftsdon", 14, { qm: 14.7 }),
            don("fd5", "FD-5", "Torkrum", "Frånluftsdon", 10),
          ]),
        ]),
        stam("stam_f2", "F2 Övriga rum", [
          gren("gren_f2g1", "F2-G1 Förvaring", [
            don("fd6", "FD-6", "Klädkammare", "Frånluftsdon", 4, { qm: 4.4 }),
            don("fd7", "FD-7", "Förråd", "Frånluftsdon", 5, { qm: 4.6 }),
          ]),
          gren("gren_f2g2", "F2-G2 Städ", [
            don("fd8", "FD-8", "Städ", "Frånluftsdon", 8, { qm: 8.4 }),
          ], false),
        ]),
      ],
    },
    updatedAt: "2026-12-22T08:00:00.000Z",
    sample: true,
  };
}

export const EXAMPLE_PROTOCOL_TEXT = `INJUSTERINGSPROTOKOLL
Villa / Brf Exempel – FTX Aggregat 1
Exempelvägen 12, Stockholm

Beteckning	Rum	System	Stam	Gren	Projekterat
TD-1	Sovrum 1	Tilluft	T1	T1-G1	8 l/s
TD-2	Sovrum 2	Tilluft	T1	T1-G1	8 l/s
TD-3	Sovrum 3	Tilluft	T1	T1-G1	6 l/s
TD-4	Allrum	Tilluft	T1	T1-G2	12 l/s
FD-1	Kök	Frånluft	F1	F1-G1	36 m³/h
FD-2	Badrum	Frånluft	F1	F1-G1	15 l/s
FD-3	WC	Frånluft	F1	F1-G1	10 l/s
F3	Tvättstuga	Frånluft	F1	F1-G2	14 l/s
T8	Hall	Tilluft	T2	T2-G2	6 l/s
`;
