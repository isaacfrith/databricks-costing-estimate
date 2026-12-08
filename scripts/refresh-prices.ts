// Builds src/data/price-snapshot.json from published price files (see docs/adr/0002).
// Run with `npm run refresh-prices`. Exits non-zero, leaving the current snapshot alone,
// if anything looks wrong.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  DBU_PRICE_KEYS,
  SQL_WAREHOUSE_SIZES,
  validatePriceSnapshot,
  type DbuPriceKey,
  type InstancePrice,
  type PriceSnapshot,
  type SqlWarehouseSize,
} from '../src/domain/priceSnapshot.ts';
import { requiredInstances, type RulesOfThumb } from '../src/domain/rulesOfThumb.ts';

const SNAPSHOT_PATH = fileURLToPath(new URL('../src/data/price-snapshot.json', import.meta.url));
const RULES_PATH = fileURLToPath(new URL('../src/data/rules-of-thumb.json', import.meta.url));

const DATABRICKS_BASE = 'https://www.databricks.com/en-pricing-assets/data/pricing';
const SOURCES = {
  databricksInstances: `${DATABRICKS_BASE}/AWS.json`,
  databricksPrices: `${DATABRICKS_BASE}/cards.json`,
  ec2: 'https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/ec2-ondemand-without-sec-sel/Asia%20Pacific%20(Sydney)/Linux/index.json',
  exchangeRate: 'https://www.rba.gov.au/statistics/tables/csv/f11.1-data.csv',
};

const BASIS: PriceSnapshot['basis'] = { cloud: 'AWS', region: 'ap-southeast-2', regionName: 'Sydney', plan: 'Premium' };
const DATABRICKS_REGION = 'AP (Sydney)';
const EC2_REGION = 'Asia Pacific (Sydney)';
const MIN_EC2_COVERAGE = 0.8;
const MAX_RATE_AGE_DAYS = 14;

// Keys in cards.json for each List Price we use.
const CARD_KEYS: Record<DbuPriceKey, string> = {
  jobsCompute: 'jobs_compute_/_jobs_compute_photon',
  jobsServerless: 'jobs_serverless',
  dltCore: 'dlt_core',
  dltPro: 'dlt_pro',
  dltAdvanced: 'dlt_advanced',
  dltServerless: 'dlt_serverless',
  sqlServerless: 'sql_serverless',
  lakeflowConnect: 'lakeflow_connect',
  interactiveServerless: 'interactive_serverless',
  allPurpose: 'all_purpose_/_all_purpose_photon',
};

type DatabricksRow = {
  cloud: string;
  instance: string;
  compute: string;
  plan: string | null;
  vcpu: string | null;
  memory: string | null;
  baserate: string;
  dburate: string;
  region: string | null;
};

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'databricks-cost-estimator price refresh', Accept: '*/*' },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.text();
}

// The source files store numbers as strings, sometimes padded ("0.200"), prefixed ("$$0.48"),
// compound ("0.126|0.088") or "X" for not available.
function parsePrice(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return Number.NaN;
  const first = value.split('|')[0].replace(/[^0-9.]/g, '');
  return first ? Number(first) : Number.NaN;
}

function databricksPrices(cards: any, problems: string[]): Record<DbuPriceKey, number> {
  const prices = {} as Record<DbuPriceKey, number>;
  const planKey = BASIS.plan.toLowerCase();
  for (const key of DBU_PRICE_KEYS) {
    const entry = cards?.[planKey]?.AWS?.[CARD_KEYS[key]];
    const price = parsePrice(entry?.[DATABRICKS_REGION]);
    if (!Number.isFinite(price)) problems.push(`cards.json has no ${DATABRICKS_REGION} price for ${CARD_KEYS[key]}`);
    prices[key] = price;
  }
  return prices;
}

function classicInstances(rows: DatabricksRow[], notes: string[]) {
  const plain = new Map<string, { vcpu: number; memoryGb: number; dbuPerHour: number }>();
  const photon = new Map<string, number>();
  const keepHigher = (name: string, existing: number | undefined, rate: number) => {
    if (existing !== undefined && existing !== rate) {
      notes.push(`${name} is listed twice (${existing} and ${rate} DBU/hr); kept the higher rate`);
    }
    return existing === undefined ? rate : Math.max(existing, rate);
  };

  for (const row of rows) {
    if (row.cloud !== 'AWS' || row.plan !== BASIS.plan) continue;
    const rate = parsePrice(row.dburate);
    if (!Number.isFinite(rate) || rate <= 0) continue;
    if (row.compute === 'Jobs Compute') {
      const prior = plain.get(row.instance);
      plain.set(row.instance, {
        vcpu: Number(row.vcpu),
        memoryGb: Number(row.memory),
        dbuPerHour: keepHigher(row.instance, prior?.dbuPerHour, rate),
      });
    } else if (row.compute === 'Jobs Compute Photon') {
      const name = row.instance.replace(/\s*\(Photon\)\s*$/, '');
      photon.set(name, keepHigher(`${name} (Photon)`, photon.get(name), rate));
    }
  }
  return { plain, photon };
}

function sqlWarehouseRates(rows: DatabricksRow[], problems: string[]): Record<SqlWarehouseSize, number> {
  const rates = {} as Record<SqlWarehouseSize, number>;
  for (const size of SQL_WAREHOUSE_SIZES) {
    const row = rows.find(
      (r) =>
        r.compute === 'SQL Serverless Compute' && r.plan === BASIS.plan && r.region === DATABRICKS_REGION && r.instance === size,
    );
    if (!row) problems.push(`AWS.json has no ${DATABRICKS_REGION} SQL Serverless rate for ${size}`);
    rates[size] = parsePrice(row?.dburate);
  }
  return rates;
}

type Ec2Instance = { price: number; vcpu: number; memoryGb: number };

function ec2Instances(ec2: any): Map<string, Ec2Instance> {
  const instances = new Map<string, Ec2Instance>();
  for (const entry of Object.values<any>(ec2?.regions?.[EC2_REGION] ?? {})) {
    const price = parsePrice(entry?.price);
    if (entry?.['Instance Type'] && price > 0) {
      instances.set(entry['Instance Type'], {
        price,
        vcpu: parsePrice(entry.vCPU),
        memoryGb: parsePrice(entry.Memory),
      });
    }
  }
  return instances;
}

// Databricks leaves vCPU or memory blank for a few instance types; AWS's figures fill the gap.
const positiveOr = (value: number, fallback: number) => (Number.isFinite(value) && value > 0 ? value : fallback);

const MONTHS: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

// RBA table F11.1 publishes "A$1 = x USD" daily; we want AUD per USD.
function rbaAudPerUsd(csv: string): { audPerUsd: number; rateDate: string } {
  const lines = csv.replace(/^﻿/, '').split(/\r?\n/);
  const seriesRow = lines.find((l) => l.startsWith('Series ID,'));
  const column = seriesRow?.split(',').indexOf('FXRUSD') ?? -1;
  if (column < 1) throw new Error('RBA F11.1: FXRUSD column not found');
  for (let i = lines.length - 1; i >= 0; i--) {
    const cells = lines[i].split(',');
    const date = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(cells[0]);
    const usdPerAud = Number(cells[column]);
    if (date && usdPerAud > 0) {
      return {
        audPerUsd: Math.round((1 / usdPerAud) * 10_000) / 10_000,
        rateDate: `${date[3]}-${MONTHS[date[2]]}-${date[1]}`,
      };
    }
  }
  throw new Error('RBA F11.1: no USD rate found');
}

const sydneyToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' });
const daysBetween = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const withoutDate = ({ asOf: _asOf, ...rest }: PriceSnapshot) => JSON.stringify(rest);

async function main() {
  const problems: string[] = [];
  const notes: string[] = [];
  const rules: RulesOfThumb = JSON.parse(await readFile(RULES_PATH, 'utf8'));

  console.log('Fetching price sources…');
  const [instancesText, cardsText, ec2Text, rbaText] = await Promise.all([
    fetchText(SOURCES.databricksInstances),
    fetchText(SOURCES.databricksPrices),
    fetchText(SOURCES.ec2),
    fetchText(SOURCES.exchangeRate),
  ]);
  const rows: DatabricksRow[] = JSON.parse(instancesText);
  const cards = JSON.parse(cardsText);
  const ec2 = ec2Instances(JSON.parse(ec2Text));

  const usdPerDbu = databricksPrices(cards, problems);
  const jobsRow = rows.find((r) => r.compute === 'Jobs Compute' && r.plan === BASIS.plan);
  if (parsePrice(jobsRow?.baserate) !== usdPerDbu.jobsCompute) {
    problems.push(`Jobs Compute price disagrees between AWS.json (${jobsRow?.baserate}) and cards.json (${usdPerDbu.jobsCompute})`);
  }

  const { plain, photon } = classicInstances(rows, notes);
  const instances: Record<string, InstancePrice> = {};
  const missingEc2: string[] = [];
  for (const name of [...plain.keys()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const aws = ec2.get(name);
    if (aws === undefined) {
      missingEc2.push(name);
      continue;
    }
    const { vcpu, memoryGb, dbuPerHour } = plain.get(name)!;
    instances[name] = {
      vcpu: positiveOr(vcpu, aws.vcpu),
      memoryGb: positiveOr(memoryGb, aws.memoryGb),
      dbuPerHour,
      photonDbuPerHour: photon.get(name) ?? null,
      ec2UsdPerHour: aws.price,
    };
  }
  const coverage = Object.keys(instances).length / Math.max(plain.size, 1);
  if (coverage < MIN_EC2_COVERAGE) {
    problems.push(`only ${(coverage * 100).toFixed(0)}% of Databricks instance types have a ${EC2_REGION} EC2 price`);
  }

  const today = sydneyToday();
  const rate = rbaAudPerUsd(rbaText);
  if (daysBetween(rate.rateDate, today) > MAX_RATE_AGE_DAYS) {
    problems.push(`latest RBA rate is from ${rate.rateDate}, more than ${MAX_RATE_AGE_DAYS} days old`);
  }

  const snapshot: PriceSnapshot = {
    asOf: today,
    basis: BASIS,
    usdPerDbu,
    sqlWarehouseDbuPerHour: sqlWarehouseRates(rows, problems),
    instances,
    exchangeRate: { audPerUsd: rate.audPerUsd, source: 'RBA', rateDate: rate.rateDate },
    sources: Object.values(SOURCES),
  };
  problems.push(...validatePriceSnapshot(snapshot, requiredInstances(rules)));

  for (const note of notes) console.log(`  note: ${note}`);
  console.log(
    `  ${Object.keys(instances).length} instance types priced; ${missingEc2.length} skipped (not sold in ${BASIS.regionName})`,
  );
  console.log(`  USD→AUD ${rate.audPerUsd} (RBA, ${rate.rateDate})`);

  if (problems.length > 0) {
    console.error('\nPrice refresh failed; the current snapshot was left unchanged:');
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }

  let current: PriceSnapshot | null = null;
  try {
    current = JSON.parse(await readFile(SNAPSHOT_PATH, 'utf8'));
  } catch {
    // First run: no snapshot yet.
  }
  if (current && withoutDate(current) === withoutDate(snapshot)) {
    console.log(`Prices unchanged since ${current.asOf}.`);
    return;
  }
  await writeFile(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Wrote a new Price Snapshot as of ${today}.`);
}

main().catch((error) => {
  console.error(`Price refresh failed: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
