// The data files the app is built with: the Price Snapshot, Rules of Thumb and settings.

import snapshotJson from './data/price-snapshot.json';
import rulesJson from './data/rules-of-thumb.json';
import settingsJson from './data/settings.json';
import type { Settings } from './domain/money.ts';
import type { PriceSnapshot } from './domain/priceSnapshot.ts';
import type { PricingInputs } from './domain/pricing.ts';
import type { RulesOfThumb } from './domain/rulesOfThumb.ts';

export const snapshot = snapshotJson as PriceSnapshot;
export const rules = rulesJson as RulesOfThumb;
export const settings = settingsJson as Settings;
export const inputs: PricingInputs = { snapshot, rules };
