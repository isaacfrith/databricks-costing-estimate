import { describe, expect, it } from 'vitest';
import { pipeline } from './fixtures.ts';
import { decodeEstimate, encodeEstimate } from './shareLink.ts';

let counter = 0;
const newId = () => `id-${++counter}`;

const encodeRaw = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('share links', () => {
  it('round-trips an Estimate, including known values and non-English text', () => {
    const estimate = {
      name: 'Churn data product — Q3 ✓',
      dataPipelines: [
        pipeline({ templateId: 'copy-system', name: 'Salesforce', sourceKind: 'app' }),
        pipeline({ templateId: 'visual-prep', buildingTime: { people: 4, hoursPerWeek: 2.5 } }),
        pipeline({
          templateId: 'transform',
          details: { lockedRunOption: 'dbt', runLengthMinutes: 25, sqlWarehouseSize: 'Small', photon: false },
        }),
      ],
    };
    const decoded = decodeEstimate(encodeEstimate(estimate, { asOf: '2026-12-09', totalAud: 1450 }), newId);
    expect(decoded?.pricedAt).toEqual({ asOf: '2026-12-09', totalAud: 1450 });
    expect(decoded?.estimate.name).toBe(estimate.name);
    expect(decoded?.estimate.dataPipelines.map(({ id: _id, ...p }) => p)).toEqual(
      estimate.dataPipelines.map(({ id: _id, ...p }) => p),
    );
  });

  it('produces URL-safe text', () => {
    const encoded = encodeEstimate({ name: '???>>>', dataPipelines: [] }, { asOf: '2026-12-09', totalAud: 0 });
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('returns null for links it cannot read', () => {
    expect(decodeEstimate('not-a-link', newId)).toBeNull();
    expect(decodeEstimate(encodeRaw({ v: 99, dataPipelines: [] }), newId)).toBeNull();
  });

  it('discards values it doesn’t recognise instead of failing', () => {
    const decoded = decodeEstimate(
      encodeRaw({
        v: 1,
        name: 'Edited by hand',
        dataPipelines: [
          { templateId: 'nope' },
          {
            templateId: 'realtime',
            frequency: 'daily',
            dataVolume: 'enormous',
            details: { workers: -3, sqlWarehouseSize: 'Huge', lockedRunOption: 'classic-job' },
          },
        ],
      }),
      newId,
    );
    expect(decoded?.pricedAt).toBeNull();
    expect(decoded?.estimate.dataPipelines).toHaveLength(1);
    const [p] = decoded!.estimate.dataPipelines;
    expect(p.frequency).toBe('continuous'); // the only Frequency a near-real-time feed allows
    expect(p.dataVolume).toBe('medium');
    expect(p.details).toEqual({ lockedRunOption: 'classic-job' });
  });

  it('keeps Building Time only for Templates that ask about it', () => {
    const decoded = decodeEstimate(
      encodeRaw({
        v: 1,
        dataPipelines: [
          { templateId: 'visual-prep', buildingTime: { people: 3, hoursPerWeek: 999 } },
          { templateId: 'transform', buildingTime: { people: 3, hoursPerWeek: 2 } },
        ],
      }),
      newId,
    );
    const [visual, transform] = decoded!.estimate.dataPipelines;
    expect(visual.buildingTime).toEqual({ people: 3, hoursPerWeek: 0 });
    expect(transform.buildingTime).toBeUndefined();
  });
});
