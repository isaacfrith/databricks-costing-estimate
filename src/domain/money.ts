import type { PriceSnapshot } from './priceSnapshot.ts';

export type Settings = {
  /** A USD→AUD rate set by hand (e.g. finance's budgeting rate); overrides the published rate when present. */
  audPerUsdOverride: number | null;
  overrideNote: string;
};

export type ExchangeRate = { audPerUsd: number; description: string };

export function exchangeRate(snapshot: PriceSnapshot, settings: Settings): ExchangeRate {
  if (settings.audPerUsdOverride && settings.audPerUsdOverride > 0) {
    const note = settings.overrideNote ? ` (${settings.overrideNote})` : ' (set by hand)';
    return {
      audPerUsd: settings.audPerUsdOverride,
      description: `1 USD = ${settings.audPerUsdOverride.toFixed(4)} AUD${note}`,
    };
  }
  const { audPerUsd, source, rateDate } = snapshot.exchangeRate;
  return { audPerUsd, description: `1 USD = ${audPerUsd.toFixed(4)} AUD, ${source} rate for ${formatDate(rateDate)}` };
}

// Estimates aren't exact, so larger amounts are rounded rather than shown to the dollar.
function roundForDisplay(amount: number): number {
  const size = Math.abs(amount);
  if (size >= 10_000) return Math.round(amount / 100) * 100;
  if (size >= 1_000) return Math.round(amount / 10) * 10;
  return amount;
}

function money(amount: number, symbol: string): string {
  const digits = amount !== 0 && Math.abs(amount) < 1 ? 2 : 0;
  const rounded = roundForDisplay(amount);
  return `${symbol}${rounded.toLocaleString('en-AU', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export const formatAud = (amount: number) => money(amount, 'A$');
export const formatUsd = (amount: number) => money(amount, 'US$');

export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
