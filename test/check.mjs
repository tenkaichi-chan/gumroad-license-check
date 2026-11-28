// Self-test: node test/check.mjs
// Uses a fake fetch for every case, then makes one real call to Gumroad with a made-up key (must be "not_found").
import { spawnSync } from "node:child_process";
import { checkLicense, accessFor, looksLikeKey } from "../index.mjs";

const fail = (m) => { console.error("FAIL:", m); process.exit(1); };
const KEY = "1A2B3C4D-5E6F7A8B-9C0D1E2F-3A4B5C6D";
const fake = (status, body) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const ok = (purchase) => fake(200, { success: true, uses: 1, purchase: { email: "buyer@example.com", ...purchase } });

if (!looksLikeKey(" 1a2b3c4d-5e6f7a8b-9c0d1e2f-3a4b5c6d ") || looksLikeKey("hello")) fail("looksLikeKey");

const cases = [
  ["active monthly", ok({ recurrence: "monthly" }), { valid: true, active: true, reason: "ok", plan: "monthly" }],
  ["one-time purchase", ok({}), { valid: true, active: true, plan: "one-time" }],
  ["cancelled, still paid up", ok({ recurrence: "yearly", subscription_cancelled_at: "2026-01-01" }), { active: true, reason: "cancelled_but_paid_up" }],
  ["renewal failed, retrying", ok({ subscription_failed_at: "2026-01-01" }), { active: true, reason: "renewal_failed_retrying" }],
  ["membership ended", ok({ subscription_ended_at: "2026-01-01" }), { active: false, reason: "subscription_ended" }],
  ["refunded", ok({ refunded: true }), { active: false, reason: "refunded" }],
  ["chargeback", ok({ chargebacked: true }), { active: false, reason: "chargebacked" }],
  ["dispute lost", ok({ disputed: true }), { active: false, reason: "disputed" }],
  ["dispute won", ok({ disputed: true, dispute_won: true }), { active: true }],
  ["unknown key", fake(404, { success: false, message: "That license does not exist for the provided product." }), { valid: false, reason: "not_found" }],
];
for (const [name, f, want] of cases) {
  const r = await checkLicense({ productId: "p", key: KEY, fetch: f });
  for (const [k, v] of Object.entries(want)) if (r[k] !== v) fail(`${name}: ${k}=${r[k]}, wanted ${v}`);
  console.log("ok ", name);
}
const bad = await checkLicense({ productId: "p", key: "not a key", fetch: () => fail("should not call Gumroad") });
if (bad.reason !== "bad_format") fail("bad_format");
console.log("ok  bad format is rejected without calling Gumroad");
let threw = false; try { await checkLicense({ productId: "p", key: KEY, fetch: fake(500, null) }); } catch { threw = true; }
if (!threw) fail("server error should throw"); console.log("ok  Gumroad outage throws (so you can retry instead of locking people out)");
if (accessFor(null).reason !== "not_found") fail("accessFor(null)");

// real call: a public product id from a live store, with a made-up key
const real = await checkLicense({ productId: "5_Gn9eNoHdcmFEBtu81Jdg==", key: KEY });
if (real.valid || real.reason !== "not_found") fail("real call " + JSON.stringify(real));
console.log("ok  real Gumroad call: made-up key -> not_found");

const cli = spawnSync("node", ["cli.mjs", "--product", "5_Gn9eNoHdcmFEBtu81Jdg==", KEY], { encoding: "utf8" });
if (cli.status !== 2 || !cli.stdout.includes("not_found")) fail("cli " + cli.status + cli.stdout + cli.stderr);
console.log("ok  CLI (exit code 2 for a key without access)");
console.log("all tests passed");
