import { useEffect, useMemo, useReducer, useState } from 'react';
import { inputs, rules, settings, snapshot } from './config.ts';
import { emptyEstimate, type TemplateId } from './domain/estimate.ts';
import { exchangeRate, formatAud, formatDate, formatUsd } from './domain/money.ts';
import { priceEstimate } from './domain/pricing.ts';
import { exampleEstimate } from './exampleEstimate.ts';
import { newId, readEstimateFromUrl, reducer, writeEstimateToUrl } from './state.ts';
import { CompareTable } from './ui/CompareTable.tsx';
import { DataPipelineCard } from './ui/DataPipelineCard.tsx';
import { EstimateSummary } from './ui/EstimateSummary.tsx';
import { Footer } from './ui/Footer.tsx';
import { ShareButton } from './ui/ShareButton.tsx';
import { TemplatePicker } from './ui/TemplatePicker.tsx';

const shared = readEstimateFromUrl();
const rate = exchangeRate(snapshot, settings);
const toAud = (usd: number) => usd * rate.audPerUsd;
const aud = (usd: number) => formatAud(toAud(usd));

type PriceChange = { was: number; now: number; asOf: string };

// An older link is repriced at today's prices; say so if the total moved.
function priceChangeSinceShared(): PriceChange | null {
  if (!shared?.pricedAt) return null;
  const { asOf, totalAud: was } = shared.pricedAt;
  const now = toAud(priceEstimate(shared.estimate, inputs).totalUsd);
  return Math.abs(now - was) >= Math.max(1, was * 0.005) ? { was, now, asOf } : null;
}

export function App() {
  const [estimate, dispatch] = useReducer(reducer, shared?.estimate ?? emptyEstimate());
  const [priceChange, setPriceChange] = useState(priceChangeSinceShared);
  const cost = useMemo(() => priceEstimate(estimate, inputs), [estimate]);
  const totalAud = toAud(cost.totalUsd);

  useEffect(() => {
    writeEstimateToUrl(estimate, { asOf: snapshot.asOf, totalAud: Math.round(totalAud * 100) / 100 });
  }, [estimate, totalAud]);

  const scrollToSoon = (id: string) =>
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));

  const addDataPipeline = (templateId: TemplateId) => {
    const id = newId();
    dispatch({ type: 'add-data-pipeline', templateId, id });
    scrollToSoon(id);
  };

  const duplicateDataPipeline = (id: string) => {
    const copyId = newId();
    dispatch({ type: 'duplicate-data-pipeline', id, newId: copyId });
    scrollToSoon(copyId);
  };

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <h1>Databricks Cost Estimator</h1>
          <p className="tagline">What will this data work cost each month? Answer a few plain questions to find out.</p>
        </div>
        <ShareButton disabled={estimate.dataPipelines.length === 0} />
      </header>

      {priceChange && (
        <div className="notice" role="status">
          <span>
            Prices have changed since this Estimate was made with prices from {formatDate(priceChange.asOf)}: it was{' '}
            {formatAud(priceChange.was)} a month and is now {formatAud(priceChange.now)}.
          </span>
          <button type="button" className="link-button" onClick={() => setPriceChange(null)}>
            Dismiss
          </button>
        </div>
      )}

      <main className="layout">
        <aside className="side-column">
          <EstimateSummary
            name={estimate.name}
            cost={cost}
            aud={aud}
            usd={formatUsd}
            onRename={(name) => dispatch({ type: 'rename-estimate', name })}
          />
        </aside>
        <div className="main-column">
          {cost.dataPipelines.length > 1 && (
            <CompareTable
              cost={cost}
              aud={aud}
              onUse={(id, lockedRunOption) => dispatch({ type: 'update-details', id, patch: { lockedRunOption } })}
            />
          )}
          {cost.dataPipelines.map((dataPipelineCost) => (
            <DataPipelineCard
              key={dataPipelineCost.dataPipeline.id}
              cost={dataPipelineCost}
              aud={aud}
              snapshot={snapshot}
              rules={rules}
              dispatch={dispatch}
              onDuplicate={() => duplicateDataPipeline(dataPipelineCost.dataPipeline.id)}
            />
          ))}
          <TemplatePicker
            first={estimate.dataPipelines.length === 0}
            onPick={addDataPipeline}
            onExample={() => dispatch({ type: 'load-estimate', estimate: exampleEstimate(newId) })}
          />
        </div>
      </main>

      <Footer snapshot={snapshot} rules={rules} rate={rate} />
    </div>
  );
}
