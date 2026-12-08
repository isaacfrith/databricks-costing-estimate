# Databricks Cost Estimator

A plain-language way for business people to put a monthly dollar figure on Databricks work before it is built, without needing to understand Databricks compute or billing jargon.

## Language

### People

**Project Owner**:
A business person who needs a budget figure for planned Databricks work, typically for a business case. The primary user.
_Avoid_: Business user, stakeholder, customer

**Engineer**:
A technical person who wants to see or adjust the compute details behind an Estimate.
_Avoid_: Developer, admin

### Estimating

**Workload**:
A recurring piece of Databricks work the business wants priced, such as a scheduled job, a pipeline, a dashboard warehouse or a model endpoint.
_Avoid_: Workflow, job (when meaning any kind of work), process

**Estimate**:
A projected monthly cost for planned Workloads, derived from a description of the work rather than from billing history.
_Avoid_: Quote, forecast, prediction

**Forecast**:
A projection of the current month's bill from usage that has already happened.
_Avoid_: Estimate, projection

**Data Pipeline**:
A Workload that moves or transforms data, such as copying a business system into Databricks or building reporting tables.
_Avoid_: Pipeline (on its own), ETL job, workflow

**Visual Data Prep**:
A Data Pipeline built on Lakeflow Designer's drag-and-drop canvas instead of in code.
_Avoid_: Designer flow, no-code pipeline

**Template**:
A pre-filled description of a common Workload that a Project Owner starts from and then adjusts.
_Avoid_: Preset, example

**Data Volume**:
How much data a Workload handles each time it runs, described in plain size bands with examples.
_Avoid_: Data size, scale

**Frequency**:
How often a Workload runs: hourly, daily, weekly or continuously.
_Avoid_: Schedule, cadence

**Complexity**:
How much processing a Workload does to its data, from a simple copy to heavy business logic.
_Avoid_: Difficulty, intensity

**Run Length**:
How long one run of a Workload takes from start to finish.
_Avoid_: Runtime (that is a Databricks software version), duration

**Building Time**:
Hours people spend building and previewing a Workload on general-purpose compute, billed separately from its scheduled runs.
_Avoid_: Development time, authoring, interactive time

**Assumption**:
A value in an Estimate the calculator worked out rather than being told, such as Run Length; replacing it with a known value narrows the Cost Range.
_Avoid_: Default, guess

**Rules of Thumb**:
The published sizing guidance that turns Data Volume, Complexity and Frequency into Assumptions about compute size and Run Length.
_Avoid_: Heuristics, model, algorithm

**Run Option**:
One specific way a Data Pipeline could be run on Databricks (such as a Serverless Job, a Classic Job, a Declarative Pipeline, dbt or managed ingestion), priced separately so options can be compared.
_Avoid_: Engine, compute type, platform

**Cost Range**:
The low-to-high monthly cost an Estimate presents, around a **Most Likely Cost**; wider when the work is harder to predict.
_Avoid_: Margin of error, buffer

### Compute and billing

**Serverless**:
Databricks-managed compute whose price includes the underlying servers, so it appears on the Databricks bill only.
_Avoid_: Managed compute

**Classic**:
Compute that runs on servers in the business's own AWS account, so it costs a Databricks charge plus a separate AWS charge.
_Avoid_: Cluster (when meaning the billing model), self-managed

**Declarative Pipeline**:
The Databricks product (Lakeflow Declarative Pipelines, formerly DLT) that is one way of running a Data Pipeline.
_Avoid_: Pipeline (on its own), DLT

**Databricks Charge**:
The part of a Workload's cost billed by Databricks.
_Avoid_: DBU cost, licence cost

**AWS Charge**:
The part of a Classic Workload's cost billed by AWS for the servers it runs on.
_Avoid_: Infra cost, EC2 cost, cloud cost

### Pricing

**List Price**:
The price Databricks publishes per unit of compute, before any negotiated or committed-use discount.
_Avoid_: Rate, rate card, our price

**Price Snapshot**:
The complete set of Databricks List Prices, AWS server prices and the USD-to-AUD exchange rate captured on one date, from which every Estimate is calculated.
_Avoid_: Price list, price file, rate card
