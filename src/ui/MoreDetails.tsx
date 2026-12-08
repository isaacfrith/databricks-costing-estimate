import { PIPELINE_EDITIONS, type Details, type PipelineEdition } from '../domain/estimate.ts';
import { SQL_WAREHOUSE_SIZES, type PriceSnapshot, type SqlWarehouseSize } from '../domain/priceSnapshot.ts';
import type { DataPipelineCost } from '../domain/pricing.ts';
import type { RulesOfThumb } from '../domain/rulesOfThumb.ts';
import { RUN_OPTION_LABELS, TEMPLATES } from '../domain/templates.ts';
import { EDITION_COPY } from './copy.ts';

type Props = {
  cost: DataPipelineCost;
  snapshot: PriceSnapshot;
  rules: RulesOfThumb;
  onChange: (patch: Partial<Details>) => void;
  onReset: () => void;
};

// Blank means "not known": the value goes back to being an Assumption.
const numberOrUndefined = (raw: string, { integer }: { integer: boolean }) => {
  if (raw.trim() === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return integer ? Math.round(n) : n;
};

function instanceGroups(snapshot: PriceSnapshot): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const name of Object.keys(snapshot.instances)) {
    const family = name.split('.')[0];
    groups.set(family, [...(groups.get(family) ?? []), name]);
  }
  return [...groups.entries()];
}

/** Engineer-level settings: known values that replace the Rules of Thumb and narrow the Cost Range. */
export function MoreDetails({ cost, snapshot, rules, onChange, onReset }: Props) {
  const p = cost.dataPipeline;
  const d = p.details;
  const ids = cost.options.map((o) => o.runOption);
  const hasClassic = ids.includes('classic-job') || ids.includes('classic-pipeline');
  const hasCluster = hasClassic || ids.some((o) => o.startsWith('serverless') || o === 'managed-ingestion');
  const continuous = p.frequency === 'continuous';
  const workersByVolume = continuous ? rules.classic.continuousWorkersByDataVolume : rules.classic.workersByDataVolume;
  const field = (name: string) => `${p.id}-${name}`;
  const knownCount = Object.keys(d).filter((k) => k !== 'lockedRunOption').length;

  return (
    <details className="more-details">
      <summary>
        More details <span className="muted">for engineers{knownCount > 0 && ` · ${knownCount} known value${knownCount === 1 ? '' : 's'}`}</span>
      </summary>

      <div className="detail-grid">
        {!continuous && (
          <div className="field">
            <label htmlFor={field('run-length')}>Known Run Length (minutes)</label>
            <input
              id={field('run-length')}
              type="number"
              min="1"
              inputMode="decimal"
              placeholder="Unknown"
              value={d.runLengthMinutes ?? ''}
              onChange={(e) => onChange({ runLengthMinutes: numberOrUndefined(e.target.value, { integer: false }) || undefined })}
            />
            <span className="hint">As measured on {RUN_OPTION_LABELS[cost.chosen.runOption]}</span>
          </div>
        )}

        {hasCluster && (
          <div className="field">
            <label htmlFor={field('workers')}>Workers</label>
            <input
              id={field('workers')}
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder={`${workersByVolume[p.dataVolume]} (assumed)`}
              value={d.workers ?? ''}
              onChange={(e) => onChange({ workers: numberOrUndefined(e.target.value, { integer: true }) })}
            />
            <span className="hint">Plus one driver{hasClassic ? '. Also sizes the serverless options' : ''}</span>
          </div>
        )}

        {hasCluster && (
          <div className="field">
            <label htmlFor={field('instance')}>Instance type</label>
            <select
              id={field('instance')}
              value={d.instanceType ?? ''}
              onChange={(e) => onChange({ instanceType: e.target.value || undefined })}
            >
              <option value="">{rules.classic.defaultInstance} (assumed)</option>
              {instanceGroups(snapshot).map(([family, names]) => (
                <optgroup key={family} label={family}>
                  {names.map((name) => {
                    const i = snapshot.instances[name];
                    return (
                      <option key={name} value={name}>
                        {name}: {i.vcpu} vCPU, {i.memoryGb} GB
                      </option>
                    );
                  })}
                </optgroup>
              ))}
            </select>
            <span className="hint">Only types sold in {snapshot.basis.regionName}</span>
          </div>
        )}

        {hasClassic && (
          <div className="field">
            <label htmlFor={field('photon')}>Photon (Classic)</label>
            <select
              id={field('photon')}
              value={d.photon === undefined ? '' : d.photon ? 'on' : 'off'}
              onChange={(e) => onChange({ photon: e.target.value === '' ? undefined : e.target.value === 'on' })}
            >
              <option value="">Off (assumed)</option>
              <option value="on">On</option>
              <option value="off">Off</option>
            </select>
            <span className="hint">About 3× the DBUs per hour, usually faster</span>
          </div>
        )}

        {ids.includes('dbt') && (
          <div className="field">
            <label htmlFor={field('warehouse')}>SQL warehouse size (dbt)</label>
            <select
              id={field('warehouse')}
              value={d.sqlWarehouseSize ?? ''}
              onChange={(e) => onChange({ sqlWarehouseSize: (e.target.value || undefined) as SqlWarehouseSize | undefined })}
            >
              <option value="">{rules.sqlWarehouse.sizeByDataVolume[p.dataVolume]} (assumed)</option>
              {SQL_WAREHOUSE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        )}

        {ids.includes('classic-pipeline') && (
          <div className="field">
            <label htmlFor={field('edition')}>Declarative Pipeline edition (classic)</label>
            <select
              id={field('edition')}
              value={d.pipelineEdition ?? ''}
              onChange={(e) => onChange({ pipelineEdition: (e.target.value || undefined) as PipelineEdition | undefined })}
            >
              <option value="">{EDITION_COPY[TEMPLATES[p.templateId].pipelineEdition]} (assumed)</option>
              {PIPELINE_EDITIONS.map((edition) => (
                <option key={edition} value={edition}>
                  {EDITION_COPY[edition]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="assumptions">
        <h4>What this cost is based on ({RUN_OPTION_LABELS[cost.chosen.runOption]})</h4>
        <ul>
          {cost.chosen.assumptions.map((a) => (
            <li key={a.label}>
              <span className={a.known ? 'tag tag-known' : 'tag tag-assumed'}>{a.known ? 'Known' : 'Assumed'}</span>
              <span className="assumption-label">{a.label}:</span> {a.value}
            </li>
          ))}
          {cost.buildingTime?.assumptions.map((a) => (
            <li key={a.label}>
              <span className={a.known ? 'tag tag-known' : 'tag tag-assumed'}>{a.known ? 'Known' : 'Assumed'}</span>
              <span className="assumption-label">{a.label}:</span> {a.value}
            </li>
          ))}
          <li>
            <span className="tag tag-assumed">Result</span>
            <span className="assumption-label">Billed time:</span> about {Math.round(cost.chosen.billedHoursPerMonth)} hours a
            month
          </li>
        </ul>
        {(knownCount > 0 || d.lockedRunOption) && (
          <button type="button" className="link-button" onClick={onReset}>
            Clear known values and go back to the Rules of Thumb
          </button>
        )}
      </div>
    </details>
  );
}
