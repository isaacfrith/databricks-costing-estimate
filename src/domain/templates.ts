import type {
  BuildingTime,
  Complexity,
  DataPipeline,
  DataVolume,
  Frequency,
  PipelineEdition,
  RunOptionId,
  TemplateId,
} from './estimate.ts';

export type Template = {
  id: TemplateId;
  name: string;
  description: string;
  example: string;
  defaults: { dataVolume: DataVolume; frequency: Frequency; complexity: Complexity };
  frequencies: Frequency[];
  /** Run Options worth comparing for this kind of work, default first. */
  runOptions: RunOptionId[];
  pipelineEdition: PipelineEdition;
  asksSourceKind: boolean;
  /** Starting Building Time, for Templates where people build the work by hand. */
  buildingTime?: BuildingTime;
};

const BATCH: Frequency[] = ['hourly', 'daily', 'weekly'];
const ANY: Frequency[] = ['hourly', 'daily', 'weekly', 'continuous'];

export const TEMPLATES: Record<TemplateId, Template> = {
  'copy-system': {
    id: 'copy-system',
    name: 'Copy a business system into Databricks',
    description: 'Bring data from a database or cloud app into Databricks on a schedule.',
    example: 'Copy yesterday’s orders from SQL Server every morning.',
    defaults: { dataVolume: 'medium', frequency: 'daily', complexity: 'simple' },
    frequencies: BATCH,
    runOptions: ['managed-ingestion', 'serverless-job', 'classic-job', 'serverless-pipeline', 'classic-pipeline'],
    pipelineEdition: 'pro',
    asksSourceKind: true,
  },
  'load-files': {
    id: 'load-files',
    name: 'Load files as they arrive',
    description: 'Pick up CSV, JSON or Parquet files that land in cloud storage.',
    example: 'Load the daily sales files a partner drops into S3.',
    defaults: { dataVolume: 'medium', frequency: 'daily', complexity: 'simple' },
    frequencies: ANY,
    runOptions: ['serverless-job', 'classic-job', 'serverless-pipeline', 'classic-pipeline'],
    pipelineEdition: 'core',
    asksSourceKind: false,
  },
  transform: {
    id: 'transform',
    name: 'Clean and combine into reporting tables',
    description: 'Turn raw data into tidy tables that reports and dashboards use.',
    example: 'Combine orders, customers and products into a sales reporting table.',
    defaults: { dataVolume: 'medium', frequency: 'daily', complexity: 'moderate' },
    frequencies: BATCH,
    runOptions: ['serverless-job', 'classic-job', 'dbt', 'serverless-pipeline', 'classic-pipeline'],
    pipelineEdition: 'core',
    asksSourceKind: false,
  },
  'visual-prep': {
    id: 'visual-prep',
    name: 'Prepare data visually (Lakeflow Designer)',
    description: 'Analysts build data prep on a drag-and-drop canvas, then schedule it to run.',
    example: 'Finance cleans and joins monthly spreadsheets without writing code.',
    defaults: { dataVolume: 'small', frequency: 'daily', complexity: 'moderate' },
    frequencies: BATCH,
    // Scheduled Visual Data Preps run as a job task, stored as a notebook.
    runOptions: ['serverless-job', 'classic-job'],
    pipelineEdition: 'core',
    asksSourceKind: false,
    buildingTime: { people: 2, hoursPerWeek: 3 },
  },
  realtime: {
    id: 'realtime',
    name: 'Near-real-time feed',
    description: 'Keep data flowing continuously so it’s ready within minutes.',
    example: 'Stream website clicks so the marketing dashboard is always current.',
    defaults: { dataVolume: 'medium', frequency: 'continuous', complexity: 'moderate' },
    frequencies: ['continuous'],
    runOptions: ['serverless-pipeline', 'classic-pipeline', 'classic-job'],
    pipelineEdition: 'core',
    asksSourceKind: false,
  },
  custom: {
    id: 'custom',
    name: 'Something else',
    description: 'Start from a blank Data Pipeline and describe it yourself.',
    example: 'Any other recurring data work.',
    defaults: { dataVolume: 'medium', frequency: 'daily', complexity: 'moderate' },
    frequencies: ANY,
    runOptions: ['serverless-job', 'classic-job', 'serverless-pipeline', 'classic-pipeline', 'dbt'],
    pipelineEdition: 'core',
    asksSourceKind: false,
  },
};

export const RUN_OPTION_LABELS: Record<RunOptionId, string> = {
  'serverless-job': 'Serverless Job',
  'classic-job': 'Classic Job',
  'serverless-pipeline': 'Declarative Pipeline (serverless)',
  'classic-pipeline': 'Declarative Pipeline (classic)',
  dbt: 'dbt on a SQL warehouse',
  'managed-ingestion': 'Managed ingestion (Lakeflow Connect)',
};

export function newDataPipeline(templateId: TemplateId, id: string): DataPipeline {
  const template = TEMPLATES[templateId];
  return {
    id,
    name: '',
    templateId,
    ...template.defaults,
    sourceKind: 'database',
    ...(template.buildingTime && { buildingTime: { ...template.buildingTime } }),
    details: {},
  };
}
