# gumroad-license-check

Check a **Gumroad license key** and get a straight answer: **should this person have access right now?**

It handles the cases people often get wrong. It's one small file with no dependencies and no API token. It works in Node 18+, Cloudflare Workers, Deno and Bun.

| Situation | `active` | `reason` |
|---|---|---|
| Normal purchase or membership | ✅ | `ok` |
| Membership cancelled, but the paid period hasn't run out | ✅ | `cancelled_but_paid_up` |
| Renewal payment failed, Gumroad is retrying the card | ✅ | `renewal_failed_retrying` |
| Membership ended | ❌ | `subscription_ended` |
| Refunded / chargeback / lost dispute | ❌ | `refunded` / `chargebacked` / `disputed` |
| Key not found (or from a different product) | ❌ | `not_found` |
| Not shaped like a Gumroad key (Gumroad isn't called) | ❌ | `bad_format` |

If Gumroad itself is down, it **throws** instead of saying "no", so you can retry rather than lock out paying customers.

## Use it

```js
import { checkLicense } from "gumroad-license-check"; // or copy index.mjs into your project

const r = await checkLicense({ productId: "YOUR_PRODUCT_ID", key: userInput });
if (r.active) unlockPro(r.plan); // plan: "monthly", "yearly", ... or "one-time"
else showMessage(r.reason);
```

`checkLicense` returns `{ valid, active, reason, plan, uses, email, purchase }`. Keep `email` and `purchase` on your server.

Options:
- `increment: true` adds 1 to the key's use count, for limiting activations.
- `fetch` lets you pass your own fetch, for tests.

**Product ID:** Gumroad shows it in the product's settings under *License key*. It isn't secret.

## Command line

```bash
npx github:tenkaichi-chan/gumroad-license-check --product YOUR_PRODUCT_ID XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX
```
It prints the result. The exit code is `0` when the key has access and `2` when it doesn't.

## Cloudflare Worker

See [`examples/worker.js`](examples/worker.js). It's a `POST /check` endpoint that returns only `{ active, plan, reason }` to the browser.

## Test

```bash
node test/check.mjs
```
It runs every case in the table above with fake Gumroad responses, then makes one real call to Gumroad with a made-up key.

## Credits

Taken from the Pro unlock in [ReelMyGame](https://reelmygame.pages.dev), a free browser tool that turns gameplay recordings into Shorts.

## Licence

MIT
