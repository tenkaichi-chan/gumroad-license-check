// Cloudflare Worker: POST /check { key } -> { active, plan, reason }
// Set GUMROAD_PRODUCT_ID as a variable (wrangler.toml [vars] or the dashboard). No secret needed.
import { checkLicense } from "../index.mjs";

export default {
  async fetch(req, env) {
    if (req.method !== "POST") return new Response("Use POST", { status: 405 });
    const { key } = await req.json().catch(() => ({}));
    try {
      const r = await checkLicense({ productId: env.GUMROAD_PRODUCT_ID, key });
      // never send the buyer's email or the raw purchase back to the browser
      return Response.json({ active: r.active, plan: r.plan || null, reason: r.reason });
    } catch {
      return Response.json({ error: "Couldn't reach Gumroad. Try again in a minute." }, { status: 502 });
    }
  },
};
