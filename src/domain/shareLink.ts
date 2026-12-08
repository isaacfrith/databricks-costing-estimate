// An Estimate travels in the URL fragment, so a link is the whole Estimate: no server needed.

import {
  COMPLEXITIES,
  DATA_VOLUMES,
  PIPELINE_EDITIONS,
  RUN_OPTIONS,
  SOURCE_KINDS,
  TEMPLATE_IDS,
  type DataPipeline,
  type Details,
  type Estimate,
} from './estimate.ts';
import { SQL_WAREHOUSE_SIZES } from './priceSnapshot.ts';
import { TEMPLATES } from './templates.ts';

/** What the Estimate cost when the link was made, so a later visit can say if prices changed. */
export type PricedAt = { asOf: string; totalAud: number };

export type SharedEstimate = { estimate: Estimate; pricedAt: PricedAt | null };

const VERSION = 1;

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (ch) => ch.charCodeAt(0)));
}

export function encodeEstimate(estimate: Estimate, pricedAt: PricedAt): string {
  const dataPipelines = estimate.dataPipelines.map(({ id: _id, ...rest }) => rest);
  return toBase64Url(JSON.stringify({ v: VERSION, name: estimate.name, dataPipelines, pricedAt }));
}

const oneOf = <T extends string>(allowed: readonly T[], value: unknown, fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const positiveNumber = (value: unknown, max: number): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max ? value : undefined;

function readDetails(raw: Record<string, unknown> = {}): Details {
  const details: Details = {};
  if (RUN_OPTIONS.includes(raw.lockedRunOption as never)) details.lockedRunOption = raw.lockedRunOption as Details['lockedRunOption'];
  const runLength = positiveNumber(raw.runLengthMinutes, 7 * 24 * 60);
  if (runLength) details.runLengthMinutes = runLength;
  if (Number.isInteger(raw.workers) && (raw.workers as number) >= 0 && (raw.workers as number) <= 500) {
    details.workers = raw.workers as number;
  }
  if (typeof raw.instanceType === 'string' && raw.instanceType.length < 40) details.instanceType = raw.instanceType;
  if (typeof raw.photon === 'boolean') details.photon = raw.photon;
  if (SQL_WAREHOUSE_SIZES.includes(raw.sqlWarehouseSize as never)) details.sqlWarehouseSize = raw.sqlWarehouseSize as Details['sqlWarehouseSize'];
  if (PIPELINE_EDITIONS.includes(raw.pipelineEdition as never)) details.pipelineEdition = raw.pipelineEdition as Details['pipelineEdition'];
  return details;
}

function readBuildingTime(raw: unknown, asked: boolean): Pick<DataPipeline, 'buildingTime'> {
  if (!asked) return {};
  const b = (raw ?? {}) as Record<string, unknown>;
  const people = Number.isInteger(b.people) && (b.people as number) >= 0 && (b.people as number) <= 1000 ? (b.people as number) : 0;
  const hoursPerWeek = typeof b.hoursPerWeek === 'number' && b.hoursPerWeek >= 0 && b.hoursPerWeek <= 168 ? b.hoursPerWeek : 0;
  return { buildingTime: { people, hoursPerWeek } };
}

/** Reads a link back into an Estimate, discarding anything it doesn't recognise. Returns null if unreadable. */
export function decodeEstimate(encoded: string, newId: () => string): SharedEstimate | null {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(fromBase64Url(encoded));
  } catch {
    return null;
  }
  if (!raw || raw.v !== VERSION || !Array.isArray(raw.dataPipelines)) return null;

  const dataPipelines: DataPipeline[] = (raw.dataPipelines as Record<string, unknown>[])
    .filter((p) => p && TEMPLATE_IDS.includes(p.templateId as never))
    .slice(0, 50)
    .map((p) => {
      const template = TEMPLATES[p.templateId as DataPipeline['templateId']];
      return {
        id: newId(),
        name: typeof p.name === 'string' ? p.name.slice(0, 120) : '',
        templateId: template.id,
        dataVolume: oneOf(DATA_VOLUMES, p.dataVolume, template.defaults.dataVolume),
        frequency: oneOf(template.frequencies, p.frequency, template.defaults.frequency),
        complexity: oneOf(COMPLEXITIES, p.complexity, template.defaults.complexity),
        sourceKind: oneOf(SOURCE_KINDS, p.sourceKind, 'database'),
        ...readBuildingTime(p.buildingTime, template.buildingTime !== undefined),
        details: readDetails(p.details as Record<string, unknown>),
      };
    });

  const at = raw.pricedAt as Record<string, unknown> | undefined;
  const pricedAt =
    at && typeof at.asOf === 'string' && typeof at.totalAud === 'number' ? { asOf: at.asOf, totalAud: at.totalAud } : null;

  return {
    estimate: { name: typeof raw.name === 'string' ? raw.name.slice(0, 120) : '', dataPipelines },
    pricedAt,
  };
}
