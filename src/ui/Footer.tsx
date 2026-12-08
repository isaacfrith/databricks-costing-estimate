import { formatDate, type ExchangeRate } from '../domain/money.ts';
import type { PriceSnapshot } from '../domain/priceSnapshot.ts';
import type { RulesOfThumb } from '../domain/rulesOfThumb.ts';

type Props = { snapshot: PriceSnapshot; rules: RulesOfThumb; rate: ExchangeRate };

export function Footer({ snapshot, rules, rate }: Props) {
  const { basis } = snapshot;
  return (
    <footer className="footer">
      <p>
        <strong>Prices:</strong> {basis.cloud} {basis.regionName} ({basis.region}), {basis.plan} plan. Databricks List
        Prices and AWS on-demand server prices as of {formatDate(snapshot.asOf)}. {rate.description}.
      </p>
      <p>
        <strong>Rules of Thumb</strong> last reviewed {formatDate(rules.lastReviewed)}. {rules.status}
      </p>
      <p>
        Excludes data storage, networking, negotiated Databricks discounts, and AWS discounts (spot, reserved instances,
        savings plans).
      </p>
      <p>Independent tool. Uses Databricks’ and AWS’s published list prices; not affiliated with Databricks.</p>
    </footer>
  );
}
