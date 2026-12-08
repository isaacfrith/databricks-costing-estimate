import { describe, expect, it } from 'vitest';
import { pipeline, testInputs } from './fixtures.ts';
import {
  applicableRunOptions,
  cheapestOption,
  chosenRunOption,
  priceBuildingTime,
  priceDataPipeline,
  priceEstimate,
  priceRunOption,
  runsPerMonth,
} from './pricing.ts';

// Hand-worked against the fixture: m6id.xlarge = 0.76 DBU/hr (2.204 with Photon), EC2 $0.2982/hr;
// Jobs $0.15, Jobs Serverless $0.39, DLT Core/Pro $0.20/$0.25, SQL Serverless $0.95 per DBU; 30.4 days a month.

const dailyTransform = pipeline({ templateId: 'transform', dataVolume: 'medium', frequency: 'daily', complexity: 'moderate' });

describe('runsPerMonth', () => {
  it('counts runs in a 30.4-day month', () => {
    expect(runsPerMonth('hourly', 30.4)).toBeCloseTo(729.6);
    expect(runsPerMonth('daily', 30.4)).toBeCloseTo(30.4);
    expect(runsPerMonth('weekly', 30.4)).toBeCloseTo(4.342857, 5);
  });
});

describe('priceRunOption', () => {
  it('prices a Classic Job as a Databricks Charge plus an AWS Charge, including start-up time', () => {
    // 1 driver + 4 workers; 20 min run + 5 min start-up = 25 min × 30.4 runs = 12.6667 h
    const cost = priceRunOption(dailyTransform, 'classic-job', testInputs);
    expect(cost.billedHoursPerMonth).toBeCloseTo(12.666667, 5);
    expect(cost.databricksUsd).toBeCloseTo(7.22, 4); // 12.6667 × 5 × 0.76 × 0.15
    expect(cost.awsUsd).toBeCloseTo(18.886, 3); // 12.6667 × 5 × 0.2982
    expect(cost.totalUsd).toBeCloseTo(26.106, 3);
    expect(cost.lowUsd).toBeCloseTo(26.106 * 0.6, 3);
    expect(cost.highUsd).toBeCloseTo(26.106 * 1.8, 3);
  });

  it('prices a Serverless Job with no AWS Charge', () => {
    // 20 × 0.6 = 12 min × 30.4 = 6.08 h; 5 × 0.76 × 2 = 7.6 DBU/hr × $0.39
    const cost = priceRunOption(dailyTransform, 'serverless-job', testInputs);
    expect(cost.awsUsd).toBe(0);
    expect(cost.billedHoursPerMonth).toBeCloseTo(6.08, 5);
    expect(cost.totalUsd).toBeCloseTo(18.02112, 5);
  });

  it('prices dbt as SQL warehouse time, including idle time after each run', () => {
    // X-Small = 6 DBU/hr; 12 min run + 10 min idle = 22 min × 30.4 = 11.1467 h × 6 × $0.95
    const cost = priceRunOption(dailyTransform, 'dbt', testInputs);
    expect(cost.totalUsd).toBeCloseTo(63.536, 3);
    expect(cost.assumptions.find((a) => a.label === 'SQL warehouse')?.value).toContain('X-Small');
  });

  it('caps an hourly SQL warehouse at always-on and warns that runs overlap', () => {
    // Very large, heavy: 160 × 0.6 = 96 min per run, so the Medium warehouse never stops: 729.6 h × 24 × $0.95
    const p = pipeline({ templateId: 'transform', dataVolume: 'veryLarge', complexity: 'heavy', frequency: 'hourly' });
    const cost = priceRunOption(p, 'dbt', testInputs);
    expect(cost.billedHoursPerMonth).toBeCloseTo(729.6, 5);
    expect(cost.totalUsd).toBeCloseTo(16634.88, 2);
    expect(cost.warnings.join(' ')).toMatch(/overlap/);
  });

  it('prices a continuous Data Pipeline for every hour of the month', () => {
    // Continuous medium: 1 driver + 2 workers; 3 × 0.76 × 2 = 4.56 DBU/hr × 729.6 h × $0.39
    const p = pipeline({ templateId: 'realtime', dataVolume: 'medium' });
    const cost = priceRunOption(p, 'serverless-pipeline', testInputs);
    expect(cost.billedHoursPerMonth).toBeCloseTo(729.6, 5);
    expect(cost.totalUsd).toBeCloseTo(1297.52064, 4);
    // Run Length is known for an always-running Data Pipeline, so the range is narrower.
    expect(cost.lowUsd).toBeCloseTo(1297.52064 * 0.8, 4);
    expect(cost.highUsd).toBeCloseTo(1297.52064 * 1.4, 4);
  });

  it('adds an always-on gateway when managed ingestion copies from a database', () => {
    // Per run: 10 × 0.6 = 6 min × 30.4 = 3.04 h × 7.6 DBU/hr × $0.39 = 9.01056
    // Gateway: 729.6 h × 0.76 × $0.20 = 110.8992 Databricks + 729.6 × 0.2982 = 217.56672 AWS
    const fromDatabase = pipeline({ templateId: 'copy-system', sourceKind: 'database' });
    const fromApp = pipeline({ templateId: 'copy-system', sourceKind: 'app' });
    const db = priceRunOption(fromDatabase, 'managed-ingestion', testInputs);
    expect(db.databricksUsd).toBeCloseTo(9.01056 + 110.8992, 4);
    expect(db.awsUsd).toBeCloseTo(217.56672, 4);
    expect(priceRunOption(fromApp, 'managed-ingestion', testInputs).totalUsd).toBeCloseTo(9.01056, 5);
  });

  it('uses the Template’s Declarative Pipeline edition unless an Engineer sets one', () => {
    // Copy a business system defaults to Pro: 10 + 5 = 15 min × 30.4 = 7.6 h × 5 × 0.76 × $0.25
    const p = pipeline({ templateId: 'copy-system' });
    expect(priceRunOption(p, 'classic-pipeline', testInputs).databricksUsd).toBeCloseTo(7.22, 4);
    const core = { ...p, details: { pipelineEdition: 'core' as const } };
    expect(priceRunOption(core, 'classic-pipeline', testInputs).databricksUsd).toBeCloseTo(5.776, 4);
  });

  it('applies the Photon rate and the assumed Photon speed-up on Classic', () => {
    // 20 × 0.5 = 10 + 5 = 15 min × 30.4 = 7.6 h; 7.6 × 5 × 2.204 × 0.15 and 7.6 × 5 × 0.2982
    const p = { ...dailyTransform, details: { photon: true } };
    const cost = priceRunOption(p, 'classic-job', testInputs);
    expect(cost.databricksUsd).toBeCloseTo(12.5628, 4);
    expect(cost.awsUsd).toBeCloseTo(11.3316, 4);
  });

  it('prices without Photon, with a warning, when the instance doesn’t offer it', () => {
    const p = { ...dailyTransform, details: { photon: true, instanceType: 'm5.xlarge' } };
    const cost = priceRunOption(p, 'classic-job', testInputs);
    expect(cost.warnings.join(' ')).toMatch(/doesn't support Photon/);
    expect(cost.databricksUsd).toBeCloseTo(12.666667 * 5 * 0.69 * 0.15, 4);
  });

  it('falls back to the default instance when the chosen one has no regional price', () => {
    const p = { ...dailyTransform, details: { instanceType: 'x9.mega' } };
    const cost = priceRunOption(p, 'classic-job', testInputs);
    expect(cost.warnings.join(' ')).toMatch(/x9\.mega/);
    expect(cost.totalUsd).toBeCloseTo(26.106, 3);
  });
});

describe('known values', () => {
  it('scales a known Run Length on the chosen Run Option to the other Run Options', () => {
    // Measured 30 min on a Classic Job, so Serverless takes 30 × 0.6 = 18 min: 30.4 × 18/60 = 9.12 h × 2.964
    const p = { ...dailyTransform, details: { lockedRunOption: 'classic-job' as const, runLengthMinutes: 30 } };
    expect(priceRunOption(p, 'serverless-job', testInputs).totalUsd).toBeCloseTo(27.03168, 5);
    const classic = priceRunOption(p, 'classic-job', testInputs);
    expect(classic.assumptions.find((a) => a.label === 'Run Length')).toEqual({
      label: 'Run Length',
      value: 'about 30 minutes per run',
      known: true,
    });
  });

  it('narrows the Cost Range as an Engineer enters known values', () => {
    const band = (details: object) => {
      const cost = priceRunOption({ ...dailyTransform, details }, 'classic-job', testInputs);
      return [cost.lowUsd / cost.totalUsd, cost.highUsd / cost.totalUsd].map((n) => Math.round(n * 100) / 100);
    };
    expect(band({})).toEqual([0.6, 1.8]);
    expect(band({ workers: 4 })).toEqual([0.7, 1.6]);
    expect(band({ runLengthMinutes: 25 })).toEqual([0.8, 1.4]);
    expect(band({ runLengthMinutes: 25, workers: 4 })).toEqual([0.9, 1.1]);
  });
});

describe('Building Time', () => {
  // Visual Data Prep defaults: small, daily, some joins; 2 people × 3 hours a week.
  const visualPrep = pipeline({ templateId: 'visual-prep' });

  it('prices people building and previewing at the serverless general-purpose rate', () => {
    // 2 × 3 h × 30.4 / 7 = 26.0571 h × 2 DBU/hr × $0.83
    const cost = priceBuildingTime(visualPrep, testInputs);
    expect(cost?.hoursPerMonth).toBeCloseTo(26.057143, 5);
    expect(cost?.totalUsd).toBeCloseTo(43.254857, 5);
    expect(cost?.lowUsd).toBeCloseTo(43.254857 * 0.5, 5);
    expect(cost?.highUsd).toBeCloseTo(43.254857 * 2, 5);
  });

  it('adds Building Time to the Data Pipeline on top of its scheduled runs', () => {
    // Scheduled Serverless Job: 10 × 0.6 = 6 min × 30.4 = 3.04 h × (3 × 0.76 × 2) DBU/hr × $0.39 = 5.406336
    const cost = priceDataPipeline(visualPrep, testInputs);
    expect(cost.chosen.runOption).toBe('serverless-job');
    expect(cost.chosen.totalUsd).toBeCloseTo(5.406336, 5);
    expect(cost.totalUsd).toBeCloseTo(5.406336 + 43.254857, 5);
    expect(cost.lowUsd).toBeCloseTo(5.406336 * 0.6 + 43.254857 * 0.5, 5);
    expect(cost.highUsd).toBeCloseTo(5.406336 * 1.8 + 43.254857 * 2, 5);
    expect(cost.awsUsd).toBe(0);
  });

  it('only applies when someone is building', () => {
    expect(priceBuildingTime({ ...visualPrep, buildingTime: { people: 0, hoursPerWeek: 3 } }, testInputs)).toBeNull();
    expect(priceBuildingTime(dailyTransform, testInputs)).toBeNull();
  });

  it('is included in the Estimate total and in the cheapest total', () => {
    const cost = priceEstimate({ name: '', dataPipelines: [visualPrep] }, testInputs);
    expect(cost.totalUsd).toBeCloseTo(48.661193, 5);
    expect(cost.cheapestTotalUsd).toBeCloseTo(48.661193, 5);
  });
});

describe('Run Options', () => {
  it('offers the Template’s Run Options with its default first', () => {
    const fromApp = pipeline({ templateId: 'copy-system', sourceKind: 'app' });
    expect(applicableRunOptions(fromApp, testInputs.rules)[0]).toBe('managed-ingestion');
    expect(chosenRunOption(dailyTransform, testInputs.rules)).toBe('serverless-job');
  });

  it('doesn’t suggest managed ingestion from a database, because of its always-on gateway', () => {
    const fromDatabase = pipeline({ templateId: 'copy-system', sourceKind: 'database' });
    expect(applicableRunOptions(fromDatabase, testInputs.rules)).toEqual([
      'serverless-job',
      'managed-ingestion',
      'classic-job',
      'serverless-pipeline',
      'classic-pipeline',
    ]);
  });

  it('leaves out Run Options that don’t suit an always-running Data Pipeline', () => {
    const p = pipeline({ templateId: 'custom', frequency: 'continuous' });
    expect(applicableRunOptions(p, testInputs.rules)).toEqual(['classic-job', 'serverless-pipeline', 'classic-pipeline']);
    expect(chosenRunOption(p, testInputs.rules)).toBe('classic-job');
  });

  it('counts a locked Run Option only when it applies', () => {
    const locked = { ...dailyTransform, details: { lockedRunOption: 'dbt' as const } };
    expect(priceDataPipeline(locked, testInputs).chosen.runOption).toBe('dbt');
    const notApplicable = { ...dailyTransform, details: { lockedRunOption: 'managed-ingestion' as const } };
    expect(priceDataPipeline(notApplicable, testInputs).chosen.runOption).toBe('serverless-job');
  });
});

describe('priceEstimate', () => {
  it('adds up the chosen Run Option of every Data Pipeline', () => {
    const lockedClassic = { ...dailyTransform, id: 'b', details: { lockedRunOption: 'classic-job' as const } };
    const cost = priceEstimate({ name: 'Churn', dataPipelines: [dailyTransform, lockedClassic] }, testInputs);
    expect(cost.totalUsd).toBeCloseTo(18.02112 + 26.106, 3);
    expect(cost.awsUsd).toBeCloseTo(18.886, 3);
    expect(cost.lowUsd).toBeCloseTo((18.02112 + 26.106) * 0.6, 3);
  });

  it('works out what the Estimate would cost if each Data Pipeline ran the cheapest way', () => {
    // Classic Job (26.106) is locked on the second, but a Serverless Job (18.02112) is cheaper for both.
    const lockedClassic = { ...dailyTransform, id: 'b', details: { lockedRunOption: 'classic-job' as const } };
    const cost = priceEstimate({ name: '', dataPipelines: [dailyTransform, lockedClassic] }, testInputs);
    expect(cheapestOption(cost.dataPipelines[1]).runOption).toBe('serverless-job');
    expect(cost.cheapestTotalUsd).toBeCloseTo(2 * 18.02112, 4);
  });

  it('costs nothing when empty', () => {
    expect(priceEstimate({ name: '', dataPipelines: [] }, testInputs).totalUsd).toBe(0);
  });
});
