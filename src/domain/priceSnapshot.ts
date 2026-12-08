// The Price Snapshot: every price an Estimate is calculated from, captured on one date.
// Written by scripts/refresh-prices.ts, read by the app. Keep this file free of imports
// so the scraper can run it directly under Node.

export type DbuPriceKey =
  | 'jobsCompute'
  | 'jobsServerless'
  | 'dltCore'
  | 'dltPro'
  | 'dltAdvanced'
  | 'dltServerless'
  | 'sqlServerless'
  | 'lakeflowConnect'
  | 'interactiveServerless'
  | 'allPurpose';

export const DBU_PRICE_KEYS: readonly DbuPriceKey[] = [
  'jobsCompute',
  'jobsServerless',
  'dltCore',
  'dltPro',
  'dltAdvanced',
  'dltServerless',
  'sqlServerless',
  'lakeflowConnect',
  'interactiveServerless',
  'allPurpose',
];

export const SQL_WAREHOUSE_SIZES = [
  '2X-Small',
  'X-Small',
  'Small',
  'Medium',
  'Large',
  'X-Large',
  '2X-Large',
  '3X-Large',
  '4X-Large',
] as const;

export type SqlWarehouseSize = (typeof SQL_WAREHOUSE_SIZES)[number];

export type InstancePrice = {
  vcpu: number;
  memoryGb: number;
  /** DBUs per hour for one node on Classic compute without Photon. */
  dbuPerHour: number;
  /** DBUs per hour for one node with Photon, or null when Photon isn't offered. */
  photonDbuPerHour: number | null;
  /** AWS EC2 on-demand Linux price per hour for one node in the snapshot's region. */
  ec2UsdPerHour: number;
};

export type PriceSnapshot = {
  /** Date the prices were captured (YYYY-MM-DD). */
  asOf: string;
  basis: {
    cloud: 'AWS';
    region: string;
    regionName: string;
    plan: 'Premium' | 'Enterprise';
  };
  /** List Price in USD per DBU, by product. */
  usdPerDbu: Record<DbuPriceKey, number>;
  sqlWarehouseDbuPerHour: Record<SqlWarehouseSize, number>;
  instances: Record<string, InstancePrice>;
  exchangeRate: {
    audPerUsd: number;
    source: string;
    /** Date the published rate applies to (YYYY-MM-DD). */
    rateDate: string;
  };
  sources: string[];
};

const isPositive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
const isIsoDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/**
 * Returns a list of problems with a snapshot; empty means it is safe to publish.
 * `requiredInstances` are instance types the Rules of Thumb depend on.
 */
export function validatePriceSnapshot(snapshot: PriceSnapshot, requiredInstances: string[] = []): string[] {
  const problems: string[] = [];

  if (!isIsoDate(snapshot.asOf)) problems.push(`asOf is not a date: ${snapshot.asOf}`);

  for (const key of DBU_PRICE_KEYS) {
    const price = snapshot.usdPerDbu?.[key];
    if (!isPositive(price) || price > 5) problems.push(`usdPerDbu.${key} is missing or implausible: ${price}`);
  }

  for (const size of SQL_WAREHOUSE_SIZES) {
    if (!isPositive(snapshot.sqlWarehouseDbuPerHour?.[size])) {
      problems.push(`sqlWarehouseDbuPerHour["${size}"] is missing`);
    }
  }

  const instances = Object.entries(snapshot.instances ?? {});
  if (instances.length < 200) problems.push(`only ${instances.length} instance types (expected at least 200)`);
  for (const [name, inst] of instances) {
    if (!isPositive(inst.dbuPerHour) || !isPositive(inst.ec2UsdPerHour)) {
      problems.push(`instance ${name} has missing prices`);
    }
    if (!isPositive(inst.vcpu) || !isPositive(inst.memoryGb)) {
      problems.push(`instance ${name} has missing vCPU or memory`);
    }
    if (inst.photonDbuPerHour !== null && !isPositive(inst.photonDbuPerHour)) {
      problems.push(`instance ${name} has an invalid Photon rate`);
    }
  }
  for (const name of requiredInstances) {
    if (!snapshot.instances?.[name]) problems.push(`required instance ${name} is missing`);
  }

  const rate = snapshot.exchangeRate?.audPerUsd;
  if (!isPositive(rate) || rate < 1 || rate > 2.5) problems.push(`audPerUsd is implausible: ${rate}`);
  if (!isIsoDate(snapshot.exchangeRate?.rateDate)) problems.push('exchangeRate.rateDate is not a date');

  return problems;
}
