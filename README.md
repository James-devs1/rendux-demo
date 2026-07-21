# Rendux — Live Demo

A self-contained, no-signup demo of **Rendux**, a property management app for landlords and letting agents.

### ▶️ [Open the live demo](https://james-devs1.github.io/rendux-demo/)

No account, no install — it runs entirely in your browser with sample data.

---

## What you can try

- **Dashboard** — rent roll, collection rate, arrears and a 6-month collection chart
- **Properties** — per-property collection rings and alerts
- **Tenants** — add, edit and search tenants across properties
- **Payments & reconciliation** — assign an unmatched bank payment to a tenant and watch collections recalculate live

Everything is editable. Use **Reset demo data** in the bottom bar to restore the original sample data.

## How it works

This demo is the real Rendux frontend running with **no backend**. `rendux-demo.js`
intercepts every `/api/*` request and serves seeded sample data from the browser,
persisting changes to `localStorage`.

PDF invoice generation and emailing are the only features not available here —
those run in the full Rendux desktop app.

## Note

This repository contains **only the demo build**. The Rendux application source,
backend and licensing are maintained privately.
