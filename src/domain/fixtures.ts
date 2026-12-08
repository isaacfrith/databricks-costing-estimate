// Fixed prices and Rules of Thumb for tests, so hand-worked numbers don't move when the
// live Price Snapshot or the draft rules are updated. Values match the 2026-12-09 snapshot.

import type { DataPipeline } from './estimate.ts';
import type { PriceSnapshot } from './priceSnapshot.ts';
import type { RulesOfThumb } from './rulesOfThumb.ts';
import { newDataPipeline } from './templates.ts';

export const testSnapshot: PriceSnapshot = {
  asOf: '2026-12-09',
  basis: { cloud: 'AWS', region: 'ap-southeast-2', regionName: 'Sydney', plan: 'Premium' },
  usdPerDbu: {
    jobsCompute: 0.15,
    jobsServerless: 0.39,
    dltCore: 0.2,
    dltPro: 0.25,
    dltAdvanced: 0.36,
    dltServerless: 0.39,
    sqlServerless: 0.95,
    lakeflowConnect: 0.39,
    interactiveServerless: 0.83,
    allPurpose: 0.55,
  },
  sqlWarehouseDbuPerHour: {
    '2X-Small': 4,
    'X-Small': 6,
    Small: 12,
    Medium: 24,
    Large: 40,
    'X-Large': 80,
    '2X-Large': 144,
    '3X-Large': 272,
    '4X-Large': 528,
  },
  instances: {
    'm6id.xlarge': { vcpu: 4, memoryGb: 16, dbuPerHour: 0.76, photonDbuPerHour: 2.204, ec2UsdPerHour: 0.2982 },
    'm5.xlarge': { vcpu: 4, memoryGb: 16, dbuPerHour: 0.69, photonDbuPerHour: null, ec2UsdPerHour: 0.24 },
  },
  exchangeRate: { audPerUsd: 1.5242, source: 'RBA', rateDate: '2026-12-08' },
  sources: [],
};

export const testRules: RulesOfThumb = {
  lastReviewed: '2026-12-09',
  status: 'test',
  daysPerMonth: 30.4,
  classic: {
    defaultInstance: 'm6id.xlarge',
    workersByDataVolume: { small: 2, medium: 4, large: 8, veryLarge: 16 },
    continuousWorkersByDataVolume: { small: 1, medium: 2, large: 4, veryLarge: 8 },
    startupMinutesPerRun: 5,
    photonRunLengthFactor: 0.5,
  },
  runLengthMinutes: {
    small: { simple: 5, moderate: 10, heavy: 20 },
    medium: { simple: 10, moderate: 20, heavy: 40 },
    large: { simple: 20, moderate: 40, heavy: 80 },
    veryLarge: { simple: 40, moderate: 80, heavy: 160 },
  },
  serverless: { dbuPerClassicDbu: 2, runLengthFactor: 0.6 },
  sqlWarehouse: {
    sizeByDataVolume: { small: '2X-Small', medium: 'X-Small', large: 'Small', veryLarge: 'Medium' },
    runLengthFactor: 0.6,
    idleMinutesAfterRun: 10,
  },
  managedIngestion: { databaseGateway: { instance: 'm6id.xlarge', nodes: 1, price: 'dltCore' } },
  buildingTime: { dbuPerHour: 2, costRange: { low: 0.5, high: 2 } },
  notForContinuous: ['serverless-job', 'dbt', 'managed-ingestion'],
  costRange: {
    nothingKnown: { low: 0.6, high: 1.8 },
    computeKnown: { low: 0.7, high: 1.6 },
    runLengthKnown: { low: 0.8, high: 1.4 },
    everythingKnown: { low: 0.9, high: 1.1 },
  },
};

export const testInputs = { snapshot: testSnapshot, rules: testRules };

export function pipeline(overrides: Partial<DataPipeline> & Pick<DataPipeline, 'templateId'>): DataPipeline {
  return { ...newDataPipeline(overrides.templateId, 'test'), ...overrides };
}
