import type { Dispatch } from 'react';
import { COMPLEXITIES, DATA_VOLUMES, SOURCE_KINDS } from '../domain/estimate.ts';
import type { PriceSnapshot } from '../domain/priceSnapshot.ts';
import type { DataPipelineCost } from '../domain/pricing.ts';
import type { RulesOfThumb } from '../domain/rulesOfThumb.ts';
import { TEMPLATES } from '../domain/templates.ts';
import type { Action } from '../state.ts';
import { Choice } from './Choice.tsx';
import { COMPLEXITY_COPY, DATA_VOLUME_COPY, describeDataPipeline, FREQUENCY_COPY, SOURCE_KIND_COPY } from './copy.ts';
import { MoreDetails } from './MoreDetails.tsx';
import { RunOptionComparison } from './RunOptionComparison.tsx';

type Props = {
  cost: DataPipelineCost;
  aud: (usd: number) => string;
  snapshot: PriceSnapshot;
  rules: RulesOfThumb;
  dispatch: Dispatch<Action>;
  onDuplicate: () => void;
};

export function DataPipelineCard({ cost, aud, snapshot, rules, dispatch, onDuplicate }: Props) {
  const p = cost.dataPipeline;
  const template = TEMPLATES[p.templateId];
  const building = p.buildingTime;
  const update = (patch: Extract<Action, { type: 'update-data-pipeline' }>['patch']) =>
    dispatch({ type: 'update-data-pipeline', id: p.id, patch });
  const name = (question: string) => `${p.id}-${question}`;

  return (
    <article className="card pipeline" id={p.id} aria-label={p.name || template.name}>
      <header className="pipeline-header">
        <div className="pipeline-title">
          <span className="eyebrow">{template.name}</span>
          <input
            className="pipeline-name"
            value={p.name}
            placeholder="Name this Data Pipeline"
            aria-label="Data Pipeline name"
            onChange={(e) => update({ name: e.target.value })}
          />
          <span className="muted small">{describeDataPipeline(p)}</span>
        </div>
        <div className="pipeline-cost">
          <span className="pipeline-total">
            {aud(cost.totalUsd)}
            <span className="per"> / month</span>
          </span>
          <span className="muted small">
            likely {aud(cost.lowUsd)} to {aud(cost.highUsd)}
          </span>
        </div>
        <button type="button" className="text-button" onClick={onDuplicate}>
          Duplicate
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={`Remove ${p.name || template.name}`}
          title="Remove"
          onClick={() => dispatch({ type: 'remove-data-pipeline', id: p.id })}
        >
          ×
        </button>
      </header>

      <div className="questions">
        {template.asksSourceKind && (
          <Choice
            legend="What are you copying from?"
            name={name('source')}
            value={p.sourceKind}
            options={SOURCE_KINDS}
            copy={SOURCE_KIND_COPY}
            onChange={(sourceKind) => update({ sourceKind })}
          />
        )}
        <Choice
          legend={p.frequency === 'continuous' ? 'How much data flows through each day?' : 'How much data does each run handle?'}
          name={name('volume')}
          value={p.dataVolume}
          options={DATA_VOLUMES}
          copy={DATA_VOLUME_COPY}
          onChange={(dataVolume) => update({ dataVolume })}
        />
        {template.frequencies.length > 1 && (
          <Choice
            legend="How often does it run?"
            name={name('frequency')}
            value={p.frequency}
            options={template.frequencies}
            copy={FREQUENCY_COPY}
            onChange={(frequency) => update({ frequency })}
          />
        )}
        {/* An always-running Data Pipeline is priced by size alone, so Complexity wouldn't change the answer. */}
        {p.frequency !== 'continuous' && (
          <Choice
            legend="How much processing does it do?"
            name={name('complexity')}
            value={p.complexity}
            options={COMPLEXITIES}
            copy={COMPLEXITY_COPY}
            onChange={(complexity) => update({ complexity })}
          />
        )}
      </div>

      {template.buildingTime && building && (
        <fieldset className="choice building-time">
          <legend>Building Time</legend>
          <div className="building-fields">
            <div className="field">
              <label htmlFor={name('builders')}>People building or changing it</label>
              <input
                id={name('builders')}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={building.people}
                onChange={(e) =>
                  update({ buildingTime: { ...building, people: Math.max(0, Math.round(Number(e.target.value) || 0)) } })
                }
              />
            </div>
            <div className="field">
              <label htmlFor={name('building-hours')}>Hours each per week</label>
              <input
                id={name('building-hours')}
                type="number"
                min="0"
                step="0.5"
                inputMode="decimal"
                value={building.hoursPerWeek}
                onChange={(e) =>
                  update({ buildingTime: { ...building, hoursPerWeek: Math.min(168, Math.max(0, Number(e.target.value) || 0)) } })
                }
              />
            </div>
          </div>
          <p className="hint">
            Time on the Designer canvas building and previewing. It’s billed separately from the scheduled runs, at a
            higher rate.
          </p>
        </fieldset>
      )}

      {cost.chosen.warnings.length > 0 && (
        <ul className="warnings" role="status">
          {cost.chosen.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <RunOptionComparison
        cost={cost}
        aud={aud}
        onUse={(lockedRunOption) => dispatch({ type: 'update-details', id: p.id, patch: { lockedRunOption } })}
      />

      <MoreDetails
        cost={cost}
        snapshot={snapshot}
        rules={rules}
        onChange={(patch) => dispatch({ type: 'update-details', id: p.id, patch })}
        onReset={() => dispatch({ type: 'reset-details', id: p.id })}
      />
    </article>
  );
}
