# Prices scraped at build time from published pricing files

Prices come from the static JSON files behind Databricks' public pricing calculator (`/en-pricing-assets/data/pricing/AWS.json` and `cards.json`) and from AWS's published EC2 on-demand price file for Sydney. A weekly build step fetches, cleans and sanity-checks them into a single Price Snapshot that ships with the site; the browser never fetches prices live. We chose build-time scraping because Databricks has no public pricing API, AWS's EC2 file can't be read cross-origin from a browser, and a format change should fail a build rather than break the calculator in front of a Project Owner.

## Consequences

- The Databricks files are internal to their website, not a supported API: their shape can change without notice, so the scraper validates what it reads and keeps the last good Price Snapshot on failure.
- Every Estimate is priced from one dated Price Snapshot, so Databricks and AWS prices are always from the same date.
- Opening an older shared Estimate reprices it against the current Price Snapshot and notes any change, since old snapshots are not kept for replay.
