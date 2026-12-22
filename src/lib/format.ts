export function parseSvNumber(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, "").replace(",", ".");
  if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === ",") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "–";
  return value.toLocaleString("sv-SE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatFlow(value: number | null | undefined): string {
  return `${formatNumber(value, 1)} l/s`;
}

export function formatKvot(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "–";
  return formatNumber(value, 2);
}

export function formatPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "–";
  const pct = value * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${formatNumber(pct, 1)} %`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}
