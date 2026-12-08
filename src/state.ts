// Estimate state for the page. The URL fragment always holds the current Estimate,
// so the address bar is the share link.

import type { DataPipeline, Details, Estimate, TemplateId } from './domain/estimate.ts';
import { decodeEstimate, encodeEstimate, type PricedAt, type SharedEstimate } from './domain/shareLink.ts';
import { newDataPipeline } from './domain/templates.ts';

export type Action =
  | { type: 'rename-estimate'; name: string }
  | { type: 'add-data-pipeline'; templateId: TemplateId; id: string }
  | { type: 'duplicate-data-pipeline'; id: string; newId: string }
  | { type: 'remove-data-pipeline'; id: string }
  | { type: 'load-estimate'; estimate: Estimate }
  | { type: 'update-data-pipeline'; id: string; patch: Partial<Omit<DataPipeline, 'id' | 'details'>> }
  | { type: 'update-details'; id: string; patch: Partial<Details> }
  | { type: 'reset-details'; id: string };

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

const updatePipeline = (estimate: Estimate, id: string, update: (p: DataPipeline) => DataPipeline): Estimate => ({
  ...estimate,
  dataPipelines: estimate.dataPipelines.map((p) => (p.id === id ? update(p) : p)),
});

// A known value set to undefined goes back to being an Assumption.
function mergeDetails(details: Details, patch: Partial<Details>): Details {
  const merged: Record<string, unknown> = { ...details, ...patch };
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
  return merged as Details;
}

export function reducer(estimate: Estimate, action: Action): Estimate {
  switch (action.type) {
    case 'rename-estimate':
      return { ...estimate, name: action.name };
    case 'add-data-pipeline':
      return { ...estimate, dataPipelines: [...estimate.dataPipelines, newDataPipeline(action.templateId, action.id)] };
    case 'duplicate-data-pipeline': {
      const index = estimate.dataPipelines.findIndex((p) => p.id === action.id);
      if (index < 0) return estimate;
      const original = estimate.dataPipelines[index];
      const copy = {
        ...original,
        id: action.newId,
        name: original.name ? `${original.name} (copy)` : '',
        details: { ...original.details },
      };
      const dataPipelines = [...estimate.dataPipelines];
      dataPipelines.splice(index + 1, 0, copy);
      return { ...estimate, dataPipelines };
    }
    case 'load-estimate':
      return action.estimate;
    case 'remove-data-pipeline':
      return { ...estimate, dataPipelines: estimate.dataPipelines.filter((p) => p.id !== action.id) };
    case 'update-data-pipeline':
      return updatePipeline(estimate, action.id, (p) => ({ ...p, ...action.patch }));
    case 'update-details':
      return updatePipeline(estimate, action.id, (p) => ({ ...p, details: mergeDetails(p.details, action.patch) }));
    case 'reset-details':
      return updatePipeline(estimate, action.id, (p) => ({ ...p, details: {} }));
  }
}

const HASH_KEY = 'e=';

export function readEstimateFromUrl(): SharedEstimate | null {
  const hash = window.location.hash.replace(/^#/, '');
  return hash.startsWith(HASH_KEY) ? decodeEstimate(hash.slice(HASH_KEY.length), newId) : null;
}

export function writeEstimateToUrl(estimate: Estimate, pricedAt: PricedAt): void {
  const hash = estimate.dataPipelines.length || estimate.name ? `#${HASH_KEY}${encodeEstimate(estimate, pricedAt)}` : '';
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
}
