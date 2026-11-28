// gumroad-license-check: verify a Gumroad license key and tell whether the buyer should have access right now.
// Works in Node 18+, Cloudflare Workers, Deno and Bun (uses fetch; no dependencies, no API token needed).
//
//   import { checkLicense } from "gumroad-license-check";
//   const r = await checkLicense({ productId: "abc123==", key: "XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" });
//   if (r.active) unlock(r.plan);
const API = "https://api.gumroad.com/v2/licenses/verify";

export const cleanKey = (k) => String(k || "").trim().toUpperCase().replace(/\s+/g, "");
// Gumroad keys look like 4 groups of 8 hex characters
export const looksLikeKey = (k) => /^[A-F0-9]{8}-[A-F0-9]{8}-[A-F0-9]{8}-[A-F0-9]{8}$/.test(cleanKey(k));

// Should this purchase have access? Returns { active, reason }.
// Memberships: a cancelled one keeps access until the paid period ends (Gumroad then sets subscription_ended_at);
// a failed renewal keeps access while Gumroad retries the card.
export function accessFor(p) {
  if (!p) return { active: false, reason: "not_found" };
  if (p.refunded) return { active: false, reason: "refunded" };
  if (p.chargebacked) return { active: false, reason: "chargebacked" };
  if (p.disputed && !p.dispute_won) return { active: false, reason: "disputed" };
  if (p.subscription_ended_at) return { active: false, reason: "subscription_ended" };
  if (p.subscription_cancelled_at) return { active: true, reason: "cancelled_but_paid_up" };
  if (p.subscription_failed_at) return { active: true, reason: "renewal_failed_retrying" };
  return { active: true, reason: "ok" };
}

/**
 * @param {{ productId: string, key: string, increment?: boolean, fetch?: typeof fetch }} opts
 *   productId: the product's ID (Gumroad > product > Content > "license key" section; older products may use the permalink)
 *   increment: true to add 1 to the key's use count (Gumroad counts activations); default false
 * @returns {Promise<{ valid: boolean, active: boolean, reason: string, plan?: string, uses?: number, email?: string, purchase?: object }>}
 */
export async function checkLicense({ productId, key, increment = false, fetch: f = globalThis.fetch }) {
  if (!productId) throw new Error("productId is required");
  const k = cleanKey(key);
  if (!looksLikeKey(k)) return { valid: false, active: false, reason: "bad_format" };
  const r = await f(API, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ product_id: productId, license_key: k, increment_uses_count: String(!!increment) }).toString(),
  });
  const d = await r.json().catch(() => null);
  // Gumroad answers 404 + success:false for unknown keys (or a key from a different product)
  if (r.status === 404 || (d && d.success === false)) return { valid: false, active: false, reason: "not_found" };
  if (!r.ok || !d || !d.purchase) throw new Error("Gumroad verify failed (HTTP " + r.status + ")");
  const p = d.purchase;
  const a = accessFor(p);
  return {
    valid: true, active: a.active, reason: a.reason,
    plan: p.recurrence || "one-time", uses: d.uses, email: p.email, purchase: p,
  };
}
