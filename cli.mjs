#!/usr/bin/env node
// Command-line wrapper for index.mjs
import { checkLicense } from "./index.mjs";

async function main() {
  const argv = process.argv.slice(2);
  const i = argv.indexOf("--product");
  const productId = i >= 0 ? argv[i + 1] : process.env.GUMROAD_PRODUCT_ID;
  const key = argv.filter((a, j) => !a.startsWith("--") && j !== i + 1)[0];
  if (!productId || !key || argv.includes("--help")) {
    console.log(`gumroad-license-check --product <product-id> <license-key>   (or set GUMROAD_PRODUCT_ID)

Checks a Gumroad license key and prints whether it should have access right now.
Exit code 0 = active, 2 = not active / not found.`);
    process.exit(argv.includes("--help") ? 0 : 1);
  }
  const r = await checkLicense({ productId, key });
  const { purchase, ...summary } = r;
  console.log(JSON.stringify(summary, null, 2));
  process.exit(r.active ? 0 : 2);
}

main().catch(e => { console.error(e.message); process.exit(1); });
