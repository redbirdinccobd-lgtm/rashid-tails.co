import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/**
 * Static & Policy Invariant Verification for firestore.rules
 * Validates that all Eight Pillars and Dirty Dozen guards are present in rules.
 */
const rulesPath = path.resolve(process.cwd(), "firestore.rules");
const draftPath = path.resolve(process.cwd(), "DRAFT_firestore.rules");
const activeRulesFile = fs.existsSync(rulesPath) ? rulesPath : draftPath;
const rulesContent = fs.readFileSync(activeRulesFile, "utf8");

assert.ok(rulesContent.includes("rules_version = '2';"), "Must use rules_version = '2'");
assert.ok(rulesContent.includes("allow read, write: if false;"), "Must include global default-deny catch-all");
assert.ok(rulesContent.includes("function isValidId(id)"), "Must define isValidId helper");
assert.ok(rulesContent.includes("request.auth.token.email_verified == true"), "Must enforce email_verified == true");
assert.ok(rulesContent.includes("affectedKeys().hasOnly"), "Must enforce affectedKeys().hasOnly on updates");
assert.ok(rulesContent.includes("request.time"), "Must enforce server timestamp request.time");
assert.ok(!/allow\s+list:\s*if\s+isSignedIn\(\)\s*;/.test(rulesContent), "Must never allow blanket list for any signed-in user");
assert.ok(!/allow\s+read:\s*if\s+isSignedIn\(\)\s*;/.test(rulesContent), "Must never allow blanket read for any signed-in user");

console.log("Security rules static Dirty Dozen invariants passed:", path.basename(activeRulesFile));
