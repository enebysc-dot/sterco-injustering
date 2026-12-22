import assert from "node:assert/strict";
import test from "node:test";
import { isProjectAdmin } from "../src/lib/access";
import type { VerifiedIdentity } from "../cursor/identity";

function person(partial: Partial<VerifiedIdentity> & { email: string; teamRole?: "admin" | "member" }): VerifiedIdentity {
  const team = partial.teamRole
    ? { appVisibility: "team" as const, teamId: 1, teamRole: partial.teamRole }
    : { appVisibility: "private" as const };
  return {
    verified: true,
    simulated: false,
    token: "",
    sub: "user:1",
    email: partial.email,
    emailVerified: true,
    name: partial.name ?? "Test",
    idp: { provider: "cursor", sub: "1" },
    stage: "production",
    expiresAt: new Date(),
    claims: {},
    kind: "person",
    userId: 1,
    ...team,
    ...partial,
  } as VerifiedIdentity;
}

test("Victor och ADMIN_EMAILS får ta bort projekt", () => {
  assert.equal(isProjectAdmin(person({ email: "victor@sterco.se" })), true);
  process.env.ADMIN_EMAILS = "chef@sterco.se";
  assert.equal(isProjectAdmin(person({ email: "chef@sterco.se" })), true);
  delete process.env.ADMIN_EMAILS;
});

test("kollegor får inte ta bort projekt", () => {
  assert.equal(isProjectAdmin(person({ email: "johan.kene@sterco.se" })), false);
  assert.equal(isProjectAdmin(person({ email: "ina@sterco.se" })), false);
  assert.equal(isProjectAdmin(person({ email: "jimmi.pisto@sterco.se" })), false);
  assert.equal(isProjectAdmin(person({ email: "member@sterco.se", teamRole: "member" })), false);
});

test("team-admin räknas som owner/admin från identity", () => {
  assert.equal(isProjectAdmin(person({ email: "lead@example.com", teamRole: "admin" })), true);
});
