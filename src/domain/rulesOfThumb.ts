import type { Complexity, DataVolume, RunOptionId } from './estimate.ts';
import type { DbuPriceKey, SqlWarehouseSize } from './priceSnapshot.ts';

export type RangeBand = { low: number; high: number };

/** Shape of src/data/rules-of-thumb.json. */
export type RulesOfThumb = {
  lastReviewed: string;
  status: string;
  daysPerMonth: number;
  classic: {
    defaultInstance: string;
    workersByDataVolume: Record<DataVolume, number>;
    continuousWorkersByDataVolume: Record<DataVolume, number>;
    startupMinutesPerRun: number;
    photonRunLengthFactor: number;
  };
  runLengthMinutes: Record<DataVolume, Record<Complexity, number>>;
  serverless: {
    dbuPerClassicDbu: number;
    runLengthFactor: number;
  };
  sqlWarehouse: {
    sizeByDataVolume: Record<DataVolume, SqlWarehouseSize>;
    runLengthFactor: number;
    idleMinutesAfterRun: number;
  };
  managedIngestion: {
    databaseGateway: { instance: string; nodes: number; price: DbuPriceKey };
  };
  buildingTime: {
    dbuPerHour: number;
    costRange: RangeBand;
  };
  notForContinuous: RunOptionId[];
  costRange: {
    nothingKnown: RangeBand;
    computeKnown: RangeBand;
    runLengthKnown: RangeBand;
    everythingKnown: RangeBand;
  };
};

/** Instance types the Rules of Thumb depend on; the Price Snapshot must include them. */
export const requiredInstances = (rules: RulesOfThumb): string[] => [
  rules.classic.defaultInstance,
  rules.managedIngestion.databaseGateway.instance,
];
