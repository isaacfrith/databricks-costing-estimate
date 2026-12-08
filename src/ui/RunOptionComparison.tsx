import type { RunOptionId } from '../domain/estimate.ts';
import type { DataPipelineCost } from '../domain/pricing.ts';
import { RUN_OPTION_LABELS } from '../domain/templates.ts';
import { RUN_OPTION_DESCRIPTIONS } from './copy.ts';

type Props = {
  cost: DataPipelineCost;
  aud: (usd: number) => string;
  onUse: (option: RunOptionId) => void;
};

const percent = (n: number) => `${Math.max(0, Math.min(100, n * 100))}%`;

/** Every Run Option for one Data Pipeline, side by side, each with its Cost Range drawn to the same scale. */
export function RunOptionComparison({ cost, aud, onUse }: Props) {
  const scale = Math.max(...cost.options.map((o) => o.highUsd), 1);
  const suggested = cost.options[0]?.runOption;

  return (
    <section className="comparison">
      <h3>How it could run</h3>
      <p className="muted small">
        The same work priced each way Databricks can run it. Your engineers will pick one, so the total uses the
        suggested option until someone chooses.
      </p>
      {cost.buildingTime && (
        <p className="saving-note">
          Plus Building Time of <strong>{aud(cost.buildingTime.totalUsd)}</strong> a month (likely{' '}
          {aud(cost.buildingTime.lowUsd)} to {aud(cost.buildingTime.highUsd)}), whichever way the scheduled runs go.
        </p>
      )}
      <ul className="options">
        {cost.options.map((o) => {
          const inUse = o.runOption === cost.chosen.runOption;
          return (
            <li key={o.runOption} className={inUse ? 'option is-in-use' : 'option'}>
              <div className="option-head">
                <span className="option-name">
                  {RUN_OPTION_LABELS[o.runOption]}
                  {o.runOption === suggested && <span className="tag">Suggested</span>}
                </span>
                <span className="option-total">{aud(o.totalUsd)}</span>
              </div>
              <p className="option-description">{RUN_OPTION_DESCRIPTIONS[o.runOption]}</p>
              <div
                className="range-bar"
                role="img"
                aria-label={`Likely between ${aud(o.lowUsd)} and ${aud(o.highUsd)}`}
              >
                <span
                  className="range-band"
                  style={{ left: percent(o.lowUsd / scale), width: percent((o.highUsd - o.lowUsd) / scale) }}
                />
                <span className="range-tick" style={{ left: percent(o.totalUsd / scale) }} />
              </div>
              <div className="option-foot">
                <span className="muted small">
                  {aud(o.lowUsd)} to {aud(o.highUsd)} · Databricks {aud(o.databricksUsd)}
                  {o.awsUsd > 0 && <> + AWS {aud(o.awsUsd)}</>}
                </span>
                {inUse ? (
                  <span className="in-use-label">In this Estimate</span>
                ) : (
                  <button type="button" className="link-button" onClick={() => onUse(o.runOption)}>
                    Use this
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
