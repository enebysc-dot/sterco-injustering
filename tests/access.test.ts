import assert from "node:assert/strict";
import test from "node:test";
import { roleForPassword } from "../src/lib/session";

test("lösenord ger rätt roll och saknade lösenord låser appen", () => {
  delete process.env.TEAM_ACCESS_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  assert.equal(roleForPassword("anything"), null);
  process.env.TEAM_ACCESS_PASSWORD = "team-test-password";
  process.env.ADMIN_PASSWORD = "admin-test-password";
  assert.equal(roleForPassword("team-test-password"), "member");
  assert.equal(roleForPassword("admin-test-password"), "admin");
  assert.equal(roleForPassword("fel"), null);
});
