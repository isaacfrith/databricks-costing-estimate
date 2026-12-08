import type { EstimateCost } from '../domain/pricing.ts';
import { TEMPLATES } from '../domain/templates.ts';

type Props = {
  name: string;
  cost: EstimateCost;
  aud: (usd: number) => string;
  usd: (usd: number) => string;
  onRename: (name: string) => void;
};

export function EstimateSummary({ name, cost, aud, usd, onRename }: Props) {
  const largest = Math.max(...cost.dataPipelines.map((d) => d.chosen.totalUsd), 1);

  return (
    <section className="card summary" aria-label="Estimate total">
      <input
        className="estimate-name"
        value={name}
        placeholder="Name this Estimate"
        aria-label="Estimate name"
        onChange={(e) => onRename(e.target.value)}
      />

      {cost.dataPipelines.length === 0 ? (
        <p className="muted">Add a Data Pipeline to see what it would cost each month.</p>
      ) : (
        <>
          <p className="summary-label">Most likely monthly cost</p>
          <p className="headline">
            {aud(cost.totalUsd)}
            <span className="per"> / month</span>
          </p>
          <p className="summary-range">
            Likely between <strong>{aud(cost.lowUsd)}</strong> and <strong>{aud(cost.highUsd)}</strong>
          </p>
          <p className="muted">About {aud(cost.totalUsd * 12)} a year</p>
          {cost.totalUsd - cost.cheapestTotalUsd >= cost.totalUsd * 0.05 && (
            <p className="saving-note">
              Could be as low as <strong>{aud(cost.cheapestTotalUsd)}</strong> a month if each Data Pipeline ran the
              cheapest way.
            </p>
          )}
          <dl className="split">
            <div>
              <dt>Databricks bill</dt>
              <dd>{aud(cost.databricksUsd)}</dd>
            </div>
            <div>
              <dt>AWS bill</dt>
              <dd>{aud(cost.awsUsd)}</dd>
            </div>
            <div>
              <dt>In US dollars</dt>
              <dd>{usd(cost.totalUsd)}</dd>
            </div>
          </dl>

          <ul className="breakdown" aria-label="Cost by Data Pipeline">
            {cost.dataPipelines.map(({ dataPipeline: p, chosen }) => (
              <li key={p.id}>
                <a href={`#${p.id}`} onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(p.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}>
                  {p.name || TEMPLATES[p.templateId].name}
                </a>
                <span className="breakdown-amount">{aud(chosen.totalUsd)}</span>
                <span className="breakdown-bar" aria-hidden="true">
                  <span style={{ width: `${(chosen.totalUsd / largest) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
