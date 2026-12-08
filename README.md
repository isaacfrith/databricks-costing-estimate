# Databricks Cost Estimator

A plain-language calculator that tells a Project Owner roughly what planned Databricks data work will cost each month, without needing to know DBUs, instance types or cluster sizes. Answer a few questions per Data Pipeline (how much data, how often, how much processing), and it prices every way the work could run, side by side, as a Cost Range around a Most Likely Cost, in AUD with USD alongside.

A Visual Data Prep (built in Lakeflow Designer) also counts Building Time: the hours people spend building and previewing it on serverless general-purpose compute, priced as its own line on top of its scheduled runs.

It's a static site with no backend and no workspace access ([ADR 0001](docs/adr/0001-standalone-calculator-no-workspace-access.md)). The whole Estimate lives in the URL, so the address bar is the share link.

Vocabulary is defined in [GLOSSARY.md](GLOSSARY.md).

## Where the numbers come from

| File | What it is | Who changes it |
| --- | --- | --- |
| `src/data/price-snapshot.json` | The Price Snapshot: Databricks List Prices (AWS, Sydney, Premium), AWS EC2 on-demand prices for Sydney, and the RBA USD→AUD rate | Generated weekly by `npm run refresh-prices` ([ADR 0002](docs/adr/0002-prices-scraped-at-build-time.md)) |
| `src/data/rules-of-thumb.json` | Rules of Thumb that turn Data Volume, Frequency and Complexity into compute size and Run Length, plus the Cost Range bands | Engineers, by hand. Update `lastReviewed` when you do |
| `src/data/settings.json` | Optional hand-set USD→AUD rate (e.g. finance's budgeting rate) that overrides the RBA rate | Engineers, by hand |

The Rules of Thumb are an initial draft. Calibrate them against two or three real pipelines with known monthly bills.

## Development

Requires Node 24 or later (the price scraper runs TypeScript directly).

```sh
npm install
npm run dev             # local site at http://localhost:5173
npm test                # cost calculation tests
npm run build           # type-check and build to dist/
npm run refresh-prices  # rebuild the Price Snapshot from the live sources
```

The cost calculations live in `src/domain/` with no UI dependencies; `src/domain/pricing.test.ts` holds hand-worked examples.

## Deployment

`.github/workflows/deploy.yml` builds and deploys to GitHub Pages on every push to `main`. Every Monday morning (Sydney time) it also refreshes the Price Snapshot and commits it if prices changed. If a price source changes its format, the refresh fails validation, the workflow fails, and the live site keeps its last good prices.

One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.

---

Independent tool. Uses Databricks' and AWS's published list prices; not affiliated with Databricks.
