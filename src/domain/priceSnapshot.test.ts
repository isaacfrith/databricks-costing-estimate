import { describe, expect, it } from 'vitest';
import snapshot from '../data/price-snapshot.json';
import rules from '../data/rules-of-thumb.json';
import { validatePriceSnapshot, type PriceSnapshot } from './priceSnapshot.ts';
import { requiredInstances, type RulesOfThumb } from './rulesOfThumb.ts';
import { testSnapshot } from './fixtures.ts';

describe('Price Snapshot', () => {
  it('the published snapshot passes validation with the current Rules of Thumb', () => {
    expect(validatePriceSnapshot(snapshot as PriceSnapshot, requiredInstances(rules as RulesOfThumb))).toEqual([]);
  });

  it('rejects missing prices, missing required instances and implausible exchange rates', () => {
    const broken: PriceSnapshot = {
      ...testSnapshot,
      usdPerDbu: { ...testSnapshot.usdPerDbu, jobsServerless: Number.NaN },
      exchangeRate: { ...testSnapshot.exchangeRate, audPerUsd: 0.65 },
    };
    const problems = validatePriceSnapshot(broken, ['m6id.xlarge', 'r9.huge']);
    expect(problems).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/jobsServerless/),
        expect.stringMatching(/r9\.huge/),
        expect.stringMatching(/audPerUsd/),
        expect.stringMatching(/instance types/),
      ]),
    );
  });
});
