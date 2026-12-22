import type { AirSide, Don, Gren, Project, Stam, SystemSide } from "./types";

export const GROSS_TOLERANCE = 0.2;
export const FINE_TOLERANCE = 0.05;
export const NEAR_TOLERANCE = 0.1;
export const PURGE_SHARE = 0.1;
export const LEAK_NOTE = 0.05;

export function measuredFlow(don: Don): number | null {
  if (don.method === "pressure") {
    if (don.k == null || don.dp == null || don.k <= 0 || don.dp < 0) return null;
    return don.k * Math.sqrt(don.dp);
  }
  if (don.qm == null || !Number.isFinite(don.qm)) return null;
  return don.qm;
}

export function kvot(don: Don): number | null {
  const qm = measuredFlow(don);
  if (qm == null || !(don.qp > 0)) return null;
  return qm / don.qp;
}

export function deviation(don: Don): number | null {
  const f = kvot(don);
  return f == null ? null : f - 1;
}

export function outsideGross(don: Don): boolean {
  const d = deviation(don);
  return d != null && Math.abs(d) > GROSS_TOLERANCE + 1e-9;
}

export function referenceDon(gren: Gren): Don | null {
  const marked = gren.don.find((d) => d.isReference);
  if (marked) return marked;
  return gren.don.length ? gren.don[gren.don.length - 1] : null;
}

export function indexDon(gren: Gren): Don | null {
  let best: Don | null = null;
  let bestF = Infinity;
  for (const don of gren.don) {
    const f = kvot(don);
    if (f == null) continue;
    if (f < bestF - 1e-12) {
      best = don;
      bestF = f;
    }
  }
  return best;
}

export function branchLimitKvot(gren: Gren): number | null {
  const idx = indexDon(gren);
  return idx ? kvot(idx) : null;
}

export function branchKvot(gren: Gren): number | null {
  const spread = (() => {
    const values = gren.don.map(kvot).filter((f): f is number => f != null);
    if (values.length < 2) return 0;
    return Math.max(...values) - Math.min(...values);
  })();
  if (spread > FINE_TOLERANCE) return branchLimitKvot(gren);
  const ref = referenceDon(gren);
  const refF = ref ? kvot(ref) : null;
  if (refF != null) return refF;
  return branchLimitKvot(gren);
}

export function sumProjected(dons: Don[]): number {
  return dons.reduce((sum, don) => sum + (don.qp > 0 ? don.qp : 0), 0);
}

export function sumMeasured(dons: Don[]): number {
  return dons.reduce((sum, don) => sum + (measuredFlow(don) ?? 0), 0);
}

export function allDon(side: SystemSide): Don[] {
  return side.stammar.flatMap((stam) => stam.grenar.flatMap((gren) => gren.don));
}

export function totals(side: SystemSide): {
  qp: number;
  qm: number;
  measuredCount: number;
  donCount: number;
  kvot: number | null;
} {
  const dons = allDon(side);
  const qp = sumProjected(dons);
  const measured = dons.filter((d) => measuredFlow(d) != null);
  const qm = sumMeasured(measured);
  return {
    qp,
    qm,
    measuredCount: measured.length,
    donCount: dons.length,
    kvot: qp > 0 && measured.length > 0 ? qm / sumProjected(measured) : null,
  };
}

export function indexGren(stam: Stam): Gren | null {
  let best: Gren | null = null;
  let bestF = Infinity;
  for (const gren of stam.grenar) {
    const f = branchLimitKvot(gren);
    if (f == null) continue;
    if (f < bestF - 1e-12) {
      best = gren;
      bestF = f;
    }
  }
  return best;
}

export function stamKvot(stam: Stam): number | null {
  const idx = indexGren(stam);
  if (idx) return branchKvot(idx);
  const dons = stam.grenar.flatMap((g) => g.don);
  const measured = dons.filter((d) => measuredFlow(d) != null);
  const qp = sumProjected(measured);
  if (qp <= 0) return null;
  return sumMeasured(measured) / qp;
}

export function indexStam(side: SystemSide): Stam | null {
  let best: Stam | null = null;
  let bestF = Infinity;
  for (const stam of side.stammar) {
    const f = stamKvot(stam);
    if (f == null) continue;
    if (f < bestF - 1e-12) {
      best = stam;
      bestF = f;
    }
  }
  return best;
}

export function referenceGren(stam: Stam): Gren | null {
  return stam.grenar.length ? stam.grenar[stam.grenar.length - 1] : null;
}

export function referenceStam(side: SystemSide): Stam | null {
  return side.stammar.length ? side.stammar[side.stammar.length - 1] : null;
}

export interface Step1Guide {
  stam: Stam;
  gren: Gren;
  index: Don | null;
  reference: Don | null;
  next: Don | null;
  targetFlow: number | null;
  referenceKvot: number | null;
  indexKvot: number | null;
  action: "measure" | "throttle-reference" | "throttle-don" | "done" | "gross";
  message: string;
}

function lowestBranch(side: SystemSide): { stam: Stam; gren: Gren } | null {
  let best: { stam: Stam; gren: Gren; f: number } | null = null;
  for (const stam of side.stammar) {
    for (const gren of stam.grenar) {
      const score = branchLimitKvot(gren);
      if (score == null) continue;
      if (!best || score < best.f) best = { stam, gren, f: score };
    }
  }
  if (best) return { stam: best.stam, gren: best.gren };
  for (const stam of side.stammar) {
    for (const gren of stam.grenar) {
      if (gren.don.length) return { stam, gren };
    }
  }
  return null;
}

export function guideStep1(side: SystemSide): Step1Guide | null {
  const start = lowestBranch(side);
  if (!start) return null;
  const { stam, gren } = start;
  const index = indexDon(gren);
  const reference = referenceDon(gren);
  const indexF = index ? kvot(index) : null;
  const refF = reference ? kvot(reference) : null;

  const unmeasured = gren.don.filter((d) => measuredFlow(d) == null);
  if (unmeasured.length) {
    return {
      stam,
      gren,
      index,
      reference,
      next: unmeasured[0],
      targetFlow: null,
      referenceKvot: refF,
      indexKvot: indexF,
      action: "measure",
      message: `Mät ${unmeasured[0].designation} i ${gren.name}. Börja i grenen med lägst kvot.`,
    };
  }

  if (index && reference && index.id !== reference.id && indexF != null && refF != null && refF > indexF + 0.02) {
    const target = indexF * reference.qp;
    return {
      stam,
      gren,
      index,
      reference,
      next: reference,
      targetFlow: target,
      referenceKvot: refF,
      indexKvot: indexF,
      action: "throttle-reference",
      message: `Stryp referensdon ${reference.designation} mot indexdonets kvot ${indexF.toFixed(2).replace(".", ",")}. Sikta gärna en aning lägre så indexdonet kan stå 100 % öppet.`,
    };
  }

  const refNow = reference ? kvot(reference) : indexF;
  if (refNow == null) {
    return {
      stam,
      gren,
      index,
      reference,
      next: reference,
      targetFlow: null,
      referenceKvot: refF,
      indexKvot: indexF,
      action: "measure",
      message: "Mät referensdonet och indexdonet innan donen stryps.",
    };
  }

  let next: Don | null = null;
  let nextF = -Infinity;
  for (const don of gren.don) {
    if (index && don.id === index.id) continue;
    const f = kvot(don);
    if (f == null) continue;
    if (f > refNow + FINE_TOLERANCE && f > nextF) {
      next = don;
      nextF = f;
    }
  }

  if (next) {
    return {
      stam,
      gren,
      index,
      reference,
      next,
      targetFlow: refNow * next.qp,
      referenceKvot: refNow,
      indexKvot: indexF,
      action: "throttle-don",
      message: `Stryp ${next.designation} (${next.room}) först – högst kvot. Målflöde q_mål = f_ref × q_p. Mät om referensdonet efter varje strypning.`,
    };
  }

  const spreadBad = gren.don.some((d) => {
    const f = kvot(d);
    return f != null && Math.abs(f - refNow) > GROSS_TOLERANCE;
  });

  return {
    stam,
    gren,
    index,
    reference,
    next: null,
    targetFlow: null,
    referenceKvot: refNow,
    indexKvot: indexF,
    action: spreadBad ? "gross" : "done",
    message: spreadBad
      ? "Grenen ligger utanför ±20 %. Grovinjustera innan fininjustering."
      : `Gren ${gren.name} är proportionell. Kontrollera att indexdon ${index?.designation ?? ""} står fullt öppet och gå vidare till nästa gren med näst lägst kvot.`,
  };
}

export interface BranchBalanceRow {
  stam: Stam;
  gren: Gren;
  reference: Don | null;
  kvot: number | null;
  isIndex: boolean;
  isReferenceBranch: boolean;
  targetFlow: number | null;
}

export function guideStep2(side: SystemSide): {
  stam: Stam | null;
  index: Gren | null;
  referenceBranch: Gren | null;
  rows: BranchBalanceRow[];
  next: BranchBalanceRow | null;
  message: string;
} {
  const stam = indexStam(side) ?? side.stammar[0] ?? null;
  if (!stam) {
    return { stam: null, index: null, referenceBranch: null, rows: [], next: null, message: "Inga stammar." };
  }
  const index = indexGren(stam);
  const referenceBranch = referenceGren(stam);
  const indexF = index ? branchKvot(index) : null;
  const rows: BranchBalanceRow[] = stam.grenar.map((gren) => {
    const ref = referenceDon(gren);
    const f = branchKvot(gren);
    const isIndex = index?.id === gren.id;
    return {
      stam,
      gren,
      reference: ref,
      kvot: f,
      isIndex,
      isReferenceBranch: referenceBranch?.id === gren.id,
      targetFlow: indexF != null && ref ? indexF * ref.qp : null,
    };
  });

  const refRow = rows.find((r) => r.isReferenceBranch) ?? null;
  let next: BranchBalanceRow | null = null;
  if (indexF != null && refRow && !refRow.isIndex && refRow.kvot != null && refRow.kvot > indexF + 0.02) {
    next = refRow;
  } else {
    const refF = refRow?.kvot ?? indexF;
    let best = -Infinity;
    for (const row of rows) {
      if (row.isIndex || row.kvot == null || refF == null) continue;
      if (row.kvot > refF + FINE_TOLERANCE && row.kvot > best) {
        next = row;
        best = row.kvot;
      }
    }
  }

  const modeHint =
    stam.grenar.some((g) => !g.hasDamper)
      ? " Saknas grenspjäll används steg 2:2: högst cirka 6 don per gren, referensdonet på nästa gren ställs något under referensgrenens kvot."
      : " Stamspjäll fullt öppna. Donen rörs inte. Lås, märk och dokumentera grenspjällen efteråt.";

  return {
    stam,
    index,
    referenceBranch,
    rows,
    next,
    message:
      (next
        ? `Stryp ${next.isReferenceBranch ? "referensgrenen" : next.gren.name} mot indexgrenens kvot. Mät referensdonet på grenen.`
        : `Stam ${stam.name}: grenarna följer indexgrenen. Gå vidare till nästa stam.`) + modeHint,
  };
}

export function guideStep3(side: SystemSide): {
  index: Stam | null;
  reference: Stam | null;
  rows: { stam: Stam; kvot: number | null; isIndex: boolean; targetHint: string }[];
  message: string;
} {
  const index = indexStam(side);
  const reference = referenceStam(side);
  const indexF = index ? stamKvot(index) : null;
  const rows = side.stammar.map((stam) => ({
    stam,
    kvot: stamKvot(stam),
    isIndex: index?.id === stam.id,
    targetHint:
      indexF != null && stamKvot(stam) != null && stamKvot(stam)! > 1.2
        ? "Kvot över 1,2 – stryp stammen till högst 1,2 innan fortsatt injustering."
        : indexF != null
          ? `Målkvot ${indexF.toFixed(2)} mot indexstammen.`
          : "Mät representativt don eller kanalflöde.",
  }));
  return {
    index,
    reference,
    rows,
    message: index
      ? `Slutbalansering: stryp övriga stammar mot indexstam ${index.name}. Stam med kvot över 1,2 stryps till högst 1,2.`
      : "Mät stammarna innan slutbalansering.",
  };
}

export function fanTargetSpeed(n1: number, qNow: number, qTarget: number): number | null {
  if (!(n1 > 0) || !(qNow > 0) || !(qTarget > 0)) return null;
  return n1 * (qTarget / qNow);
}

export function designTotal(project: Project, side: AirSide): number {
  const base = totals(project[side]).qp;
  if (side === "tilluft" && project.rotatingHx && project.purgeEnabled) {
    return base * (1 + PURGE_SHARE);
  }
  return base;
}

export function balanceSummary(project: Project): {
  tillQp: number;
  franQp: number;
  tillQm: number;
  franQm: number;
  ratio: number | null;
  label: string;
  tone: "ok" | "warn" | "bad" | "neutral";
} {
  const t = totals(project.tilluft);
  const f = totals(project.franluft);
  const till = t.measuredCount === t.donCount && t.donCount > 0 ? t.qm : t.qp;
  const fran = f.measuredCount === f.donCount && f.donCount > 0 ? f.qm : f.qp;
  if (!(till > 0) || !(fran > 0)) {
    return { tillQp: t.qp, franQp: f.qp, tillQm: t.qm, franQm: f.qm, ratio: null, label: "Saknar flöden", tone: "neutral" };
  }
  const ratio = fran / till;
  if (ratio >= 1 && ratio <= 1.1) {
    return {
      tillQp: t.qp,
      franQp: f.qp,
      tillQm: t.qm,
      franQm: f.qm,
      ratio,
      label: "Lätt undertryck – lämpligt för bostads-FTX",
      tone: "ok",
    };
  }
  if (ratio > 1.1) {
    return {
      tillQp: t.qp,
      franQp: f.qp,
      tillQm: t.qm,
      franQm: f.qm,
      ratio,
      label: "Frånluften är mer än 10 % över tilluften",
      tone: "warn",
    };
  }
  return {
    tillQp: t.qp,
    franQp: f.qp,
    tillQm: t.qm,
    franQm: f.qm,
    ratio,
    label: "Tilluften är högre än frånluften – kontrollera tryckbalansen",
    tone: "bad",
  };
}

export function branchSpread(gren: Gren): number | null {
  const values = gren.don.map(kvot).filter((f): f is number => f != null);
  if (values.length < 2) return null;
  return Math.max(...values) - Math.min(...values);
}

export function donBalanceTone(don: Don, refF: number | null): "ok" | "near" | "gross" | "idle" {
  const f = kvot(don);
  if (f == null) return "idle";
  if (Math.abs(f - 1) > GROSS_TOLERANCE) return "gross";
  if (refF != null && Math.abs(f - refF) <= FINE_TOLERANCE) return "ok";
  if (refF != null && Math.abs(f - refF) <= NEAR_TOLERANCE) return "near";
  return "idle";
}
