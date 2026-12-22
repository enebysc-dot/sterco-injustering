import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export type TeamRole = "admin" | "member";

export interface TeamSession {
  name: string;
  role: TeamRole;
}

const COOKIE = "sterco_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

function passwordsConfigured(): boolean {
  return Boolean(process.env.TEAM_ACCESS_PASSWORD?.trim() && process.env.ADMIN_PASSWORD?.trim());
}

export function accessConfigured(): boolean {
  return passwordsConfigured();
}

function digest(value: string): Buffer {
  return createHmac("sha256", "sterco-password-compare").update(value).digest();
}

function safeEqual(left: string, right: string): boolean {
  const a = digest(left);
  const b = digest(right);
  return timingSafeEqual(a, b);
}

export function roleForPassword(password: string): TeamRole | null {
  const admin = process.env.ADMIN_PASSWORD?.trim() ?? "";
  const team = process.env.TEAM_ACCESS_PASSWORD?.trim() ?? "";
  if (!admin || !team) return null;
  const adminMatch = safeEqual(password, admin);
  const teamMatch = safeEqual(password, team);
  if (adminMatch) return "admin";
  if (teamMatch) return "member";
  return null;
}

async function sessionSecret(): Promise<string> {
  const existing = await sql<{ value: string }>("select value from app_secrets where name = $1", ["SESSION_SECRET"]);
  if (existing[0]?.value) return existing[0].value;
  const created = randomBytes(32).toString("hex");
  await sql(
    "insert into app_secrets (name, value) values ($1, $2) on conflict (name) do nothing",
    ["SESSION_SECRET", created],
  );
  const stored = await sql<{ value: string }>("select value from app_secrets where name = $1", ["SESSION_SECRET"]);
  if (!stored[0]?.value) throw new Error("Kunde inte skapa session.");
  return stored[0].value;
}

function encode(payload: string): string {
  return Buffer.from(payload).toString("base64url");
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export async function createSessionCookie(session: TeamSession, secure: boolean): Promise<string> {
  const secret = await sessionSecret();
  const payload = encode(JSON.stringify({ ...session, exp: Date.now() + MAX_AGE_SECONDS * 1000 }));
  const token = `${payload}.${sign(payload, secret)}`;
  const parts = [
    `${COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${MAX_AGE_SECONDS}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(secure: boolean): string {
  const parts = [`${COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function requestIsSecure(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return new URL(request.url).protocol === "https:";
}

function readCookie(request: Request): string {
  const header = request.headers.get("cookie") ?? "";
  const match = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  return match ? match.slice(COOKIE.length + 1) : "";
}

export async function readSession(request: Request): Promise<TeamSession | null> {
  if (!accessConfigured()) return null;
  const token = readCookie(request);
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const secret = await sessionSecret();
  const expected = sign(payload, secret);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as TeamSession & { exp?: number };
    if (!parsed?.name || (parsed.role !== "admin" && parsed.role !== "member")) return null;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return { name: parsed.name, role: parsed.role };
  } catch {
    return null;
  }
}

export function unauthorized(): Response {
  return Response.json(
    { error: "unauthorized" },
    { status: 401, headers: { "cache-control": "private, no-store" } },
  );
}

export async function requireSession(request: Request): Promise<TeamSession | Response> {
  if (!accessConfigured()) return unauthorized();
  const session = await readSession(request);
  if (!session) return unauthorized();
  return session;
}
