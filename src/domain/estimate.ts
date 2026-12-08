import type { SqlWarehouseSize } from './priceSnapshot.ts';

export const DATA_VOLUMES = ['small', 'medium', 'large', 'veryLarge'] as const;
export type DataVolume = (typeof DATA_VOLUMES)[number];

export const FREQUENCIES = ['hourly', 'daily', 'weekly', 'continuous'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const COMPLEXITIES = ['simple', 'moderate', 'heavy'] as const;
export type Complexity = (typeof COMPLEXITIES)[number];

export const SOURCE_KINDS = ['app', 'database'] as const;
/** What a "copy a business system" Data Pipeline copies from. */
export type SourceKind = (typeof SOURCE_KINDS)[number];

export const RUN_OPTIONS = [
  'serverless-job',
  'classic-job',
  'serverless-pipeline',
  'classic-pipeline',
  'dbt',
  'managed-ingestion',
] as const;
export type RunOptionId = (typeof RUN_OPTIONS)[number];

export const PIPELINE_EDITIONS = ['core', 'pro', 'advanced'] as const;
/** Edition of a Classic Declarative Pipeline. */
export type PipelineEdition = (typeof PIPELINE_EDITIONS)[number];

export const TEMPLATE_IDS = ['copy-system', 'load-files', 'transform', 'visual-prep', 'realtime', 'custom'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** Known values an Engineer has entered; each one replaces an Assumption. */
export type Details = {
  lockedRunOption?: RunOptionId;
  /** Known Run Length, in minutes, for the Run Option in use. */
  runLengthMinutes?: number;
  workers?: number;
  instanceType?: string;
  photon?: boolean;
  sqlWarehouseSize?: SqlWarehouseSize;
  pipelineEdition?: PipelineEdition;
};

/** Building Time: people building and previewing a Workload, and hours each spends a week. */
export type BuildingTime = { people: number; hoursPerWeek: number };

export type DataPipeline = {
  id: string;
  name: string;
  templateId: TemplateId;
  dataVolume: DataVolume;
  frequency: Frequency;
  complexity: Complexity;
  sourceKind: SourceKind;
  /** Only for Templates that ask about Building Time. */
  buildingTime?: BuildingTime;
  details: Details;
};

export type Estimate = {
  name: string;
  dataPipelines: DataPipeline[];
};

export const emptyEstimate = (): Estimate => ({ name: '', dataPipelines: [] });
