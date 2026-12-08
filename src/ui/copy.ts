// Plain-language wording for the questions a Project Owner answers.

import type {
  Complexity,
  DataPipeline,
  DataVolume,
  Frequency,
  PipelineEdition,
  RunOptionId,
  SourceKind,
  TemplateId,
} from '../domain/estimate.ts';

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

export const RUN_OPTION_DESCRIPTIONS: Record<RunOptionId, string> = {
  'serverless-job': 'Databricks provides the servers and you pay only while it runs.',
  'classic-job': 'Runs on servers in your AWS account. Cheaper per hour, but AWS bills too and each run waits for start-up.',
  'serverless-pipeline': 'Databricks’ managed pipeline product on Databricks’ servers, with retries and data checks built in.',
  'classic-pipeline': 'The same managed pipeline product, on servers in your AWS account.',
  dbt: 'Your team’s dbt project, sending its SQL to a Databricks SQL warehouse.',
  'managed-ingestion': 'Databricks’ ready-made connectors copy the data for you.',
};

const WHAT_IT_DOES: Record<TemplateId, (p: DataPipeline) => string> = {
  'copy-system': (p) => (p.sourceKind === 'app' ? 'Copies a cloud app' : 'Copies a database'),
  'load-files': () => 'Loads arriving files',
  transform: () => 'Builds reporting tables',
  'visual-prep': () => 'Prepares data visually',
  realtime: () => 'Streams data continuously',
  custom: () => 'Custom data work',
};

/** One plain-English line describing a Data Pipeline, e.g. "Copies a database · medium data · once a day · simple copy". */
export function describeDataPipeline(p: DataPipeline): string {
  const continuous = p.frequency === 'continuous';
  const parts = [
    WHAT_IT_DOES[p.templateId](p),
    `${DATA_VOLUME_COPY[p.dataVolume].label.toLowerCase()} data${continuous ? ' a day' : ''}`,
    FREQUENCY_COPY[p.frequency].label.toLowerCase(),
  ];
  if (!continuous) parts.push(COMPLEXITY_COPY[p.complexity].label.toLowerCase());
  const { people = 0, hoursPerWeek = 0 } = p.buildingTime ?? {};
  if (people > 0 && hoursPerWeek > 0) parts.push(`${people} building ${hoursPerWeek} h a week`);
  return parts.join(' · ');
}
