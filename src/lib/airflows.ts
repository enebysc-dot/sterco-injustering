export interface AirflowRef {
  id: string;
  group: string;
  space: string;
  value: string;
  note: string;
  source: string;
}

export const AIRFLOW_REFS: AirflowRef[] = [
  { id: "b1", group: "Bostad", space: "Lägenhet, någon vistas", value: "0,35 l/s·m²", note: "Lägsta uteluftsflöde", source: "BBR 6:251" },
  { id: "b2", group: "Bostad", space: "Lägenhet, ingen vistas", value: "≥ 0,10 l/s·m²", note: "Om styrbart per bostad", source: "BBR 6:251" },
  { id: "b3", group: "Bostad", space: "Lägenhet", value: "0,5 rv/h", note: "Alternativt 0,35 l/s·m² eller 4 l/s·person", source: "FoHMFS 2014:18" },
  { id: "b4", group: "Bostad", space: "Sovrum", value: "T 4 l/s per sovplats", note: "Tilluft", source: "t.o.m. BBR 11" },
  { id: "b5", group: "Bostad", space: "Kök", value: "F 10 l/s", note: "Grundflöde. Forcering eller vädring.", source: "t.o.m. BBR 11" },
  { id: "b6", group: "Bostad", space: "Pentry, kokvrå", value: "F 15 l/s", note: "", source: "t.o.m. BBR 11" },
  { id: "b7", group: "Bostad", space: "Bad/dusch med fönster", value: "F 10 l/s", note: "+1 l/s per m² över 5 m²", source: "t.o.m. BBR 11" },
  { id: "b8", group: "Bostad", space: "Bad/dusch utan fönster", value: "F 10 l/s", note: "Forcering till 30 l/s, alternativt F 15 l/s", source: "t.o.m. BBR 11" },
  { id: "b9", group: "Bostad", space: "Toalett", value: "F 10 l/s", note: "", source: "t.o.m. BBR 11" },
  { id: "b10", group: "Bostad", space: "Klädkammare ≤ 1 m²", value: "Överluftsdon", note: "", source: "BVL 7" },
  { id: "b11", group: "Bostad", space: "Klädkammare > 1 m²", value: "0,35 l/s·m²", note: "Ej under 2 l/s", source: "SBN 80 / BVL 7" },
  { id: "b12", group: "Bostad", space: "Förråd", value: "F 0,35 l/s·m²", note: "", source: "SBN 80" },
  { id: "b13", group: "Bostad", space: "Tvättstuga, torkrum", value: "F 10 l/s", note: "+1 l/s per m² över 5 m²", source: "BBR 11 / SBN 80" },
  { id: "b14", group: "Bostad", space: "Trapphall", value: "5 l/s per lägenhet", note: "Avskilt trapphus", source: "SBN 80, BVL 7" },
  { id: "k1", group: "Kontor", space: "Kontorsverksamhet", value: "0,35 l/s·m²", note: "Lägsta flöde", source: "BBR 6:251" },
  { id: "k2", group: "Kontor", space: "Kontorsrum, grupprum", value: "0,35 l/s·m² + 7 l/s·p", note: "", source: "AFS 2020:1" },
  { id: "k3", group: "Kontor", space: "Små kontorsrum", value: "10 l/s", note: "Tolkning", source: "Minimikrav utg. 12" },
  { id: "k4", group: "Kontor", space: "Konferensrum", value: "min 50 l/s", note: "Alternativt 0,35 + 9 l/s·p vid 0,5 p/m²", source: "Tolkning" },
  { id: "k5", group: "Kontor", space: "WC", value: "F 15 l/s per stol", note: "", source: "AFS 2009:2" },
  { id: "k6", group: "Kontor", space: "Städ", value: "lägst 15 l/s", note: "", source: "AFS 2009:2" },
  { id: "k7", group: "Kontor", space: "Kontorsförråd, arkiv", value: "1,0 l/s·m²", note: "", source: "Tolkning" },
  { id: "s1", group: "Skola", space: "Förskola, lek/allrum", value: "0,35 l/s·m²", note: "Även 0,35 + 7 l/s·p vid 0,4 p/m²", source: "BBR / AFS 2020:1" },
  { id: "s2", group: "Skola", space: "Klassrum, grupprum", value: "0,35 + 7 l/s·p", note: "Vid 0,5 p/m²", source: "AFS 2020:1" },
  { id: "s3", group: "Skola", space: "WC förskola", value: "F 15 l/s per stol", note: "", source: "Minimikrav utg. 12" },
  { id: "s4", group: "Skola", space: "Städ förskola", value: "3,0 l/s·m²", note: "Lägst 15 l/s", source: "Minimikrav utg. 12" },
];

export function searchAirflows(query: string): AirflowRef[] {
  const q = query.trim().toLowerCase();
  if (!q) return AIRFLOW_REFS;
  return AIRFLOW_REFS.filter((row) =>
    `${row.group} ${row.space} ${row.value} ${row.note} ${row.source}`.toLowerCase().includes(q),
  );
}

export function bostadFlow(areaM2: number): number {
  return Math.round(areaM2 * 0.35 * 10) / 10;
}
