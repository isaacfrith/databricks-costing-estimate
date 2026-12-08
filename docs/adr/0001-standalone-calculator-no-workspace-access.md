# Standalone calculator with no workspace access

The estimator is a static browser app that never connects to a Databricks workspace or account: it prices planned Workloads from published List Prices and a description of the work, not from billing history. We chose this over a Databricks App reading `system.billing` because the first problem is pricing work that doesn't exist yet (an Estimate, not a Forecast), Project Owners shouldn't need workspace access or credentials to get a number, and a static site is far simpler to host and share.

## Consequences

- Estimates use List Prices only; negotiated or committed-use discounts are not reflected.
- Forecasting the month-end bill from actual usage would need a different component with workspace access; it is not a feature of this app.
