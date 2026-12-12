# 🖌️ Pals Paint Website — `pals-web`

The Pals Paint website **and online store**. Angular 18 (NgModules, SSR via `@angular/ssr`), hosted on Netlify.

🌐 **Live site**: [www.palspaint.com](https://palspaint.netlify.app/)

**Platform documentation:** `scan4earn-server/docs/` (storefront API: `docs/technical/05-api-reference.md`; this app's internals: `docs/technical/09-client-apps.md`). Lighthouse / build tuning notes: [`PERFORMANCE_OPTIMIZATIONS.md`](PERFORMANCE_OPTIMIZATIONS.md). Browser smoke test: `node e2e/storefront-smoke.cdp.js`.

## How it fits together

pals-web is the storefront of one **Scan4Earn Application** — "Pals Paint Store" (type `ECOMMERCE`). Scan4Earn is the
backend: catalog, stock, cart, orders, shopper sign-in, payments and invoices all live there. This site only calls the
Scan4Earn storefront API (`/api/ecommerce/v1`); there is no admin area here any more — the store owner manages products,
orders, coupons, payments and scan history from the **Scan4Earn owner dashboard**.

| Setting | Where | Value |
|---|---|---|
| API base | `src/app/shared/constants/config.ts` | automatic: `http://localhost:8080` when the site runs on localhost, else `https://api.scan4earn.com` |
| Application id | same file, `VERIFICATION_APP_ID` | `0d2ff2de-29cd-43ea-a3ce-f547056463d6` (sent as `X-Verification-App-Id` on every API call) |
| Online ordering on/off | `public/mockApi/feature-flags.json` → `isOnlineOrderEnabled` | `true` shows Login / Cart |

## Shopper features

- **Catalog** from the API, with the static catalog in `shared/constants/products.ts` as the first paint / SEO / offline fallback.
  Each pack size is a Scan4Earn product (SKU); products sharing `attributes.family_slug` form one product page.
- **Sign in** with email or mobile + one-time code (the same step creates the account; no passwords). Session kept in
  `localStorage` for 30 days and renewed automatically.
- **Cart**, **wishlist**, **address book**, optional **shade** per line (sent with the order as `metadata.shades`).
- **Checkout**: saved or new address, payment method = whatever the store accepts right now (online via the gateway's
  hosted checkout, and/or cash on delivery), discount codes. Totals are always computed by the server.
- **Orders**: list, detail with live status, cancel (while the store allows it), **invoice download** once paid.

### Payments
Online payments open Razorpay Checkout with the gateway order the server created; the order is confirmed only when
Scan4Earn receives the gateway's signed webhook — the page just waits for it. With the server on the mock gateway
(`PAYMENT_GATEWAY=mock`, local development) checkout shows **Simulate successful payment / failure** buttons instead.

## Run locally

```bash
npm install
npm start                 # http://localhost:4200 → talks to http://localhost:8080
```
For a complete local stack, run the Scan4Earn server against a database built with `scan4earn-database`
(`full_setup.sql` + migrations + seeds — `seeds/003_pals_demo.sql` creates this store with the same id, its catalog,
COD + a verified mock payment account). With `OTP_DEV_MODE=true` on the server every code is `000000`.

## Build & deploy

`npm run build:ssr` (Netlify runs `netlify-build`). Remember to allow the site's origin on the API (`CORS_ALLOWED_ORIGINS`
on the server; verified custom domains are allowed automatically).
