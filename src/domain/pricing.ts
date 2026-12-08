// Turns an Estimate into monthly costs. Pure functions: no UI, no fetching.

import type { DataPipeline, Estimate, Frequency, RunOptionId } from './estimate.ts';
import type { DbuPriceKey, InstancePrice, PriceSnapshot } from './priceSnapshot.ts';
import type { RangeBand, RulesOfThumb } from './rulesOfThumb.ts';
import { TEMPLATES } from './templates.ts';

export type PricingInputs = { snapshot: PriceSnapshot; rules: RulesOfThumb };

export type Assumption = { label: string; value: string; known: boolean };

export type RunOptionCost = {
  runOption: RunOptionId;
  databricksUsd: number;
  awsUsd: number;
  /** Most Likely Cost per month. */
  totalUsd: number;
  lowUsd: number;
  highUsd: number;
  billedHoursPerMonth: number;
  assumptions: Assumption[];
  warnings: string[];
};

/** What people building and previewing a Data Pipeline cost, separate from its scheduled runs. */
export type BuildingTimeCost = {
  databricksUsd: number;
  totalUsd: number;
  lowUsd: number;
  highUsd: number;
  hoursPerMonth: number;
  assumptions: Assumption[];
};

export type DataPipelineCost = {
  dataPipeline: DataPipeline;
  options: RunOptionCost[];
  chosen: RunOptionCost;
  buildingTime: BuildingTimeCost | null;
  /** The chosen Run Option plus any Building Time. */
  databricksUsd: number;
  awsUsd: number;
  totalUsd: number;
  lowUsd: number;
  highUsd: number;
};

export type EstimateCost = {
  dataPipelines: DataPipelineCost[];
  databricksUsd: number;
  awsUsd: number;
  totalUsd: number;
  lowUsd: number;
  highUsd: number;
  /** Most Likely Cost if every Data Pipeline used its cheapest Run Option. */
  cheapestTotalUsd: number;
};

const MINUTES_BETWEEN_RUNS: Record<Exclude<Frequency, 'continuous'>, number> = {
  hourly: 60,
  daily: 24 * 60,
  weekly: 7 * 24 * 60,
};

const EDITION_PRICE: Record<string, DbuPriceKey> = { core: 'dltCore', pro: 'dltPro', advanced: 'dltAdvanced' };
const EDITION_LABEL: Record<string, string> = { core: 'Core', pro: 'Pro', advanced: 'Advanced' };

const isClassic = (o: RunOptionId) => o === 'classic-job' || o === 'classic-pipeline';
const isServerless = (o: RunOptionId) =>
  o === 'serverless-job' || o === 'serverless-pipeline' || o === 'managed-ingestion';

/** Run Options worth comparing for a Data Pipeline, the suggested one first. */
export function applicableRunOptions(p: DataPipeline, rules: RulesOfThumb): RunOptionId[] {
  let options = TEMPLATES[p.templateId].runOptions;
  // Managed ingestion from a database needs an always-on gateway, which usually dwarfs the
  // copying itself, so it shouldn't be the suggestion the total is built on.
  if (p.sourceKind === 'database' && options[0] === 'managed-ingestion') {
    options = [...options.slice(1, 2), 'managed-ingestion', ...options.slice(2)];
  }
  return p.frequency === 'continuous' ? options.filter((o) => !rules.notForContinuous.includes(o)) : options;
}

/** The Run Option an Estimate counts: the Engineer's choice if they locked one, else the Template's default. */
export function chosenRunOption(p: DataPipeline, rules: RulesOfThumb): RunOptionId {
  const options = applicableRunOptions(p, rules);
  const locked = p.details.lockedRunOption;
  return locked && options.includes(locked) ? locked : options[0];
}

export function runsPerMonth(frequency: Exclude<Frequency, 'continuous'>, daysPerMonth: number): number {
  return (daysPerMonth * 24 * 60) / MINUTES_BETWEEN_RUNS[frequency];
}

function usesPhoton(p: DataPipeline, option: RunOptionId): boolean {
  return isClassic(option) && p.details.photon === true;
}

function runLengthFactor(option: RunOptionId, photon: boolean, rules: RulesOfThumb): number {
  if (isClassic(option)) return photon ? rules.classic.photonRunLengthFactor : 1;
  if (option === 'dbt') return rules.sqlWarehouse.runLengthFactor;
  return rules.serverless.runLengthFactor;
}

/**
 * Run Length on a Classic cluster without Photon, the yardstick every Run Option scales from.
 * A known Run Length was measured on the chosen Run Option, so convert it back first.
 */
function baselineRunLengthMinutes(p: DataPipeline, rules: RulesOfThumb): number {
  const known = p.details.runLengthMinutes;
  if (known && known > 0) {
    const reference = chosenRunOption(p, rules);
    return known / runLengthFactor(reference, usesPhoton(p, reference), rules);
  }
  return rules.runLengthMinutes[p.dataVolume][p.complexity];
}

type Cluster = { instanceName: string; instance: InstancePrice; workers: number; nodes: number };

function cluster(p: DataPipeline, inputs: PricingInputs, warnings: string[]): Cluster {
  const { snapshot, rules } = inputs;
  let instanceName = p.details.instanceType ?? rules.classic.defaultInstance;
  if (!snapshot.instances[instanceName]) {
    warnings.push(`${instanceName} has no price in ${snapshot.basis.regionName}, so ${rules.classic.defaultInstance} was used.`);
    instanceName = rules.classic.defaultInstance;
  }
  const byVolume =
    p.frequency === 'continuous' ? rules.classic.continuousWorkersByDataVolume : rules.classic.workersByDataVolume;
  const workers = p.details.workers ?? byVolume[p.dataVolume];
  return { instanceName, instance: snapshot.instances[instanceName], workers, nodes: workers + 1 };
}

function rangeBand(p: DataPipeline, option: RunOptionId, rules: RulesOfThumb): RangeBand {
  const runLengthKnown = p.frequency === 'continuous' || (p.details.runLengthMinutes ?? 0) > 0;
  const computeKnown =
    (isClassic(option) && p.details.workers !== undefined) ||
    (option === 'dbt' && p.details.sqlWarehouseSize !== undefined);
  const bands = rules.costRange;
  if (runLengthKnown && computeKnown) return bands.everythingKnown;
  if (runLengthKnown) return bands.runLengthKnown;
  if (computeKnown) return bands.computeKnown;
  return bands.nothingKnown;
}

const minutes = (m: number) => `${Math.round(m)} minute${Math.round(m) === 1 ? '' : 's'}`;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function priceRunOption(p: DataPipeline, option: RunOptionId, inputs: PricingInputs): RunOptionCost {
  const { snapshot, rules } = inputs;
  const days = rules.daysPerMonth;
  const continuous = p.frequency === 'continuous';
  const runs = continuous ? 0 : runsPerMonth(p.frequency as Exclude<Frequency, 'continuous'>, days);
  const allMonthHours = 24 * days;
  const knownRunLength = (p.details.runLengthMinutes ?? 0) > 0;
  const assumptions: Assumption[] = [];
  const warnings: string[] = [];

  let photon = usesPhoton(p, option);
  const c = cluster(p, inputs, warnings);
  if (photon && c.instance.photonDbuPerHour === null) {
    warnings.push(`${c.instanceName} doesn't support Photon, so it was priced without it.`);
    photon = false;
  }

  const runLength = baselineRunLengthMinutes(p, rules) * runLengthFactor(option, photon, rules);
  if (!continuous) {
    assumptions.push({ label: 'Run Length', value: `about ${minutes(runLength)} per run`, known: knownRunLength });
  }

  let databricksUsd = 0;
  let awsUsd = 0;
  let billedHours = 0;

  if (isClassic(option)) {
    const priceKey: DbuPriceKey =
      option === 'classic-job' ? 'jobsCompute' : EDITION_PRICE[p.details.pipelineEdition ?? TEMPLATES[p.templateId].pipelineEdition];
    const dbuPerNode = photon ? (c.instance.photonDbuPerHour as number) : c.instance.dbuPerHour;
    if (continuous) {
      billedHours = allMonthHours;
    } else {
      const billedPerRun = runLength + rules.classic.startupMinutesPerRun;
      billedHours = (runs * billedPerRun) / 60;
      assumptions.push({
        label: 'Cluster start-up',
        value: `${minutes(rules.classic.startupMinutesPerRun)} per run, billed`,
        known: false,
      });
    }
    assumptions.push({
      label: 'Cluster',
      value: `${c.nodes} × ${c.instanceName} (1 driver + ${c.workers} worker${c.workers === 1 ? '' : 's'})`,
      known: p.details.workers !== undefined,
    });
    assumptions.push({ label: 'Photon', value: photon ? 'On' : 'Off', known: p.details.photon !== undefined });
    if (option === 'classic-pipeline') {
      const edition = p.details.pipelineEdition ?? TEMPLATES[p.templateId].pipelineEdition;
      assumptions.push({ label: 'Edition', value: EDITION_LABEL[edition], known: p.details.pipelineEdition !== undefined });
    }
    databricksUsd = billedHours * c.nodes * dbuPerNode * snapshot.usdPerDbu[priceKey];
    awsUsd = billedHours * c.nodes * c.instance.ec2UsdPerHour;
  } else if (isServerless(option)) {
    const priceKey: DbuPriceKey =
      option === 'serverless-job' ? 'jobsServerless' : option === 'serverless-pipeline' ? 'dltServerless' : 'lakeflowConnect';
    const dbuPerHour = c.nodes * c.instance.dbuPerHour * rules.serverless.dbuPerClassicDbu;
    billedHours = continuous ? allMonthHours : (runs * runLength) / 60;
    assumptions.push({
      label: 'Serverless usage',
      value: `about ${round1(dbuPerHour)} DBUs per hour while running`,
      known: false,
    });
    databricksUsd = billedHours * dbuPerHour * snapshot.usdPerDbu[priceKey];

    if (option === 'managed-ingestion' && p.sourceKind === 'database') {
      const g = rules.managedIngestion.databaseGateway;
      const gi = snapshot.instances[g.instance];
      databricksUsd += allMonthHours * g.nodes * gi.dbuPerHour * snapshot.usdPerDbu[g.price];
      awsUsd += allMonthHours * g.nodes * gi.ec2UsdPerHour;
      assumptions.push({
        label: 'Database gateway',
        value: `${g.nodes} × ${g.instance} running all month`,
        known: false,
      });
    }
  } else {
    const size = p.details.sqlWarehouseSize ?? rules.sqlWarehouse.sizeByDataVolume[p.dataVolume];
    const gap = MINUTES_BETWEEN_RUNS[p.frequency as Exclude<Frequency, 'continuous'>];
    const billedPerRun = Math.min(runLength + rules.sqlWarehouse.idleMinutesAfterRun, gap);
    billedHours = (runs * billedPerRun) / 60;
    assumptions.push({
      label: 'SQL warehouse',
      value: `${size}, staying on ${minutes(rules.sqlWarehouse.idleMinutesAfterRun)} after each run`,
      known: p.details.sqlWarehouseSize !== undefined,
    });
    databricksUsd = billedHours * snapshot.sqlWarehouseDbuPerHour[size] * snapshot.usdPerDbu.sqlServerless;
  }

  if (p.frequency === 'hourly' && runLength > 60) {
    warnings.push('Each run takes longer than an hour, so runs would overlap. Consider making it always running.');
  }

  const totalUsd = databricksUsd + awsUsd;
  const band = rangeBand(p, option, rules);
  return {
    runOption: option,
    databricksUsd,
    awsUsd,
    totalUsd,
    lowUsd: totalUsd * band.low,
    highUsd: totalUsd * band.high,
    billedHoursPerMonth: billedHours,
    assumptions,
    warnings,
  };
}

/** The least expensive Run Option for a Data Pipeline (the first listed wins a tie). */
export function cheapestOption(cost: DataPipelineCost): RunOptionCost {
  return cost.options.reduce((best, o) => (o.totalUsd < best.totalUsd ? o : best));
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Building Time is billed at the serverless general-purpose rate, whatever Run Option the scheduled runs use. */
export function priceBuildingTime(p: DataPipeline, inputs: PricingInputs): BuildingTimeCost | null {
  const { snapshot, rules } = inputs;
  const { people = 0, hoursPerWeek = 0 } = p.buildingTime ?? {};
  if (people <= 0 || hoursPerWeek <= 0) return null;
  const hoursPerMonth = (people * hoursPerWeek * rules.daysPerMonth) / 7;
  const totalUsd = hoursPerMonth * rules.buildingTime.dbuPerHour * snapshot.usdPerDbu.interactiveServerless;
  return {
    databricksUsd: totalUsd,
    totalUsd,
    lowUsd: totalUsd * rules.buildingTime.costRange.low,
    highUsd: totalUsd * rules.buildingTime.costRange.high,
    hoursPerMonth,
    assumptions: [
      {
        label: 'Building Time',
        value: `${plural(people, 'person')} × ${plural(hoursPerWeek, 'hour')} a week, about ${Math.round(hoursPerMonth)} hours a month`,
        known: true,
      },
      {
        label: 'Serverless general-purpose usage',
        value: `about ${round1(rules.buildingTime.dbuPerHour)} DBUs per person per hour while building`,
        known: false,
      },
    ],
  };
}

export function priceDataPipeline(p: DataPipeline, inputs: PricingInputs): DataPipelineCost {
  const options = applicableRunOptions(p, inputs.rules).map((o) => priceRunOption(p, o, inputs));
  const chosenId = chosenRunOption(p, inputs.rules);
  const chosen = options.find((o) => o.runOption === chosenId) as RunOptionCost;
  const buildingTime = priceBuildingTime(p, inputs);
  const plus = (pick: (c: RunOptionCost | BuildingTimeCost) => number) =>
    pick(chosen) + (buildingTime ? pick(buildingTime) : 0);
  return {
    dataPipeline: p,
    options,
    chosen,
    buildingTime,
    databricksUsd: plus((c) => c.databricksUsd),
    awsUsd: chosen.awsUsd,
    totalUsd: plus((c) => c.totalUsd),
    lowUsd: plus((c) => c.lowUsd),
    highUsd: plus((c) => c.highUsd),
  };
}

export function priceEstimate(estimate: Estimate, inputs: PricingInputs): EstimateCost {
  const dataPipelines = estimate.dataPipelines.map((p) => priceDataPipeline(p, inputs));
  const sum = (pick: (d: DataPipelineCost) => number) => dataPipelines.reduce((t, d) => t + pick(d), 0);
  return {
    dataPipelines,
    databricksUsd: sum((d) => d.databricksUsd),
    awsUsd: sum((d) => d.awsUsd),
    totalUsd: sum((d) => d.totalUsd),
    lowUsd: sum((d) => d.lowUsd),
    highUsd: sum((d) => d.highUsd),
    cheapestTotalUsd: sum((d) => cheapestOption(d).totalUsd + (d.buildingTime?.totalUsd ?? 0)),
  };
}
