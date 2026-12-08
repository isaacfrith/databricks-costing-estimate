// Plain-language wording for the questions a Project Owner answers.

import type { Complexity, DataVolume, Frequency, PipelineEdition, SourceKind } from '../domain/estimate.ts';

export type ChoiceCopy = { label: string; hint: string };

export const DATA_VOLUME_COPY: Record<DataVolume, ChoiceCopy> = {
  small: { label: 'Small', hint: 'Under 1 GB, like a day of orders from a small online shop' },
  medium: { label: 'Medium', hint: '1–50 GB, like a day of transactions for a mid-sized retailer' },
  large: { label: 'Large', hint: '50–500 GB, like a day of website clicks for a national brand' },
  veryLarge: { label: 'Very large', hint: 'Over 500 GB, like a day of call records for a telco' },
};

export const FREQUENCY_COPY: Record<Frequency, ChoiceCopy> = {
  hourly: { label: 'Every hour', hint: '24 runs a day' },
  daily: { label: 'Once a day', hint: 'About 30 runs a month' },
  weekly: { label: 'Once a week', hint: 'About 4 runs a month' },
  continuous: { label: 'Always running', hint: 'Data ready within minutes' },
};

export const COMPLEXITY_COPY: Record<Complexity, ChoiceCopy> = {
  simple: { label: 'Simple copy', hint: 'Copied as-is, maybe renamed' },
  moderate: { label: 'Some joins and clean-up', hint: 'Combine a few sources, remove duplicates, fix formats' },
  heavy: { label: 'Heavy logic', hint: 'Many joins, complex business rules, years of history' },
};

export const SOURCE_KIND_COPY: Record<SourceKind, ChoiceCopy> = {
  app: { label: 'A cloud app', hint: 'Such as Salesforce or Workday' },
  database: { label: 'A database', hint: 'Such as SQL Server, Oracle or Postgres' },
};

export const EDITION_COPY: Record<PipelineEdition, string> = {
  core: 'Core',
  pro: 'Pro (adds change data capture)',
  advanced: 'Advanced (adds data quality checks)',
};
