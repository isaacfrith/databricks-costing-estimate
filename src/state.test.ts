import { describe, expect, it } from 'vitest';
import { pipeline } from './domain/fixtures.ts';
import { reducer } from './state.ts';

describe('reducer', () => {
  it('duplicates a Data Pipeline straight after the original, keeping its known values', () => {
    const a = pipeline({ templateId: 'transform', id: 'a', name: 'Sales tables', details: { workers: 6 } });
    const b = pipeline({ templateId: 'load-files', id: 'b' });
    const next = reducer({ name: '', dataPipelines: [a, b] }, { type: 'duplicate-data-pipeline', id: 'a', newId: 'c' });
    expect(next.dataPipelines.map((p) => p.id)).toEqual(['a', 'c', 'b']);
    expect(next.dataPipelines[1]).toMatchObject({ name: 'Sales tables (copy)', details: { workers: 6 } });
    expect(next.dataPipelines[1].details).not.toBe(a.details);
  });

  it('turns a cleared known value back into an Assumption', () => {
    const a = pipeline({ templateId: 'transform', id: 'a', details: { workers: 6, photon: true } });
    const next = reducer({ name: '', dataPipelines: [a] }, { type: 'update-details', id: 'a', patch: { workers: undefined } });
    expect(next.dataPipelines[0].details).toEqual({ photon: true });
  });
});
