import type { VerifiedIdentity } from "../../cursor/identity";

const OWNER_EMAIL = "victor@sterco.se";

export function viewerLabel(identity: VerifiedIdentity): string {
  return identity.name.trim() || identity.email.trim() || "Okänd användare";
}

export function adminEmails(): string[] {
  const extra = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([OWNER_EMAIL, ...extra]));
}

export function isProjectAdmin(identity: VerifiedIdentity): boolean {
  if (identity.kind !== "person") return false;
  const email = identity.email.trim().toLowerCase();
  if (email && adminEmails().includes(email)) return true;
  return identity.appVisibility === "team" && identity.teamRole === "admin";
}
