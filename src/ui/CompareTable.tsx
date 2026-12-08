import type { RunOptionId } from '../domain/estimate.ts';
import { cheapestOption, type DataPipelineCost, type EstimateCost } from '../domain/pricing.ts';
import { RUN_OPTION_LABELS, TEMPLATES } from '../domain/templates.ts';
import { describeDataPipeline } from './copy.ts';

type Props = {
  cost: EstimateCost;
  aud: (usd: number) => string;
  onUse: (dataPipelineId: string, option: RunOptionId) => void;
};

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

// Only point out a cheaper Run Option when the difference is worth a business user's attention.
function saving(d: DataPipelineCost) {
  const cheapest = cheapestOption(d);
  const amount = d.chosen.totalUsd - cheapest.totalUsd;
  return amount > 0 && amount >= d.chosen.totalUsd * 0.05 ? { cheapest, amount } : null;
}

/** Every Data Pipeline in the Estimate in one table, with how each runs and what it costs. */
export function CompareTable({ cost, aud, onUse }: Props) {
  const total = cost.totalUsd || 1;

  return (
    <section className="card compare" aria-labelledby="compare-heading">
      <div>
        <h2 id="compare-heading">Your Data Pipelines side by side</h2>
        <p className="muted small">
          Change how any of them runs here, or select a name to adjust its details.
        </p>
      </div>

      <table className="compare-table">
        <thead>
          <tr>
            <th scope="col">Data Pipeline</th>
            <th scope="col">Runs as</th>
            <th scope="col" className="num">
              Per month
            </th>
            <th scope="col" className="num">
              Per year
            </th>
            <th scope="col">Share of total</th>
          </tr>
        </thead>
        <tbody>
          {cost.dataPipelines.map((d) => {
            const p = d.dataPipeline;
            const cheaper = saving(d);
            const share = d.totalUsd / total;
            return (
              <tr key={p.id}>
                <th scope="row" data-label="Data Pipeline">
                  <a
                    href={`#${p.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo(p.id);
                    }}
                  >
                    {p.name || TEMPLATES[p.templateId].name}
                  </a>
                  <span className="muted small">{describeDataPipeline(p)}</span>
                </th>
                <td data-label="Runs as">
                  <select
                    aria-label={`How ${p.name || TEMPLATES[p.templateId].name} runs`}
                    value={d.chosen.runOption}
                    onChange={(e) => onUse(p.id, e.target.value as RunOptionId)}
                  >
                    {d.options.map((o) => (
                      <option key={o.runOption} value={o.runOption}>
                        {RUN_OPTION_LABELS[o.runOption]} · {aud(o.totalUsd)}
                      </option>
                    ))}
                  </select>
                  {d.buildingTime && (
                    <span className="muted small">+ {aud(d.buildingTime.totalUsd)} Building Time</span>
                  )}
                  {cheaper && (
                    <span className="saving">
                      {aud(cheaper.amount)} a month less as {RUN_OPTION_LABELS[cheaper.cheapest.runOption]}
                    </span>
                  )}
                </td>
                <td className="num" data-label="Per month">
                  <strong>{aud(d.totalUsd)}</strong>
                  <span className="muted small">
                    {aud(d.lowUsd)} to {aud(d.highUsd)}
                  </span>
                </td>
                <td className="num" data-label="Per year">
                  {aud(d.totalUsd * 12)}
                </td>
                <td data-label="Share of total">
                  <span className="share">
                    <span className="share-bar" aria-hidden="true">
                      <span style={{ width: `${share * 100}%` }} />
                    </span>
                    <span className="small">{Math.round(share * 100)}%</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="compare-spacer" />
            <td className="num" data-label="Per month">
              <strong>{aud(cost.totalUsd)}</strong>
              <span className="muted small">
                {aud(cost.lowUsd)} to {aud(cost.highUsd)}
              </span>
            </td>
            <td className="num" data-label="Per year">
              <strong>{aud(cost.totalUsd * 12)}</strong>
            </td>
            <td className="compare-spacer" />
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
