// A ready-made Estimate so a first-time visitor can see how the calculator works.

import type { DataPipeline, Estimate } from './domain/estimate.ts';
import { newDataPipeline } from './domain/templates.ts';

export function exampleEstimate(newId: () => string): Estimate {
  const make = (base: DataPipeline, changes: Partial<DataPipeline>): DataPipeline => ({ ...base, ...changes });
  return {
    name: 'Churn data product (example)',
    dataPipelines: [
      make(newDataPipeline('copy-system', newId()), { name: 'Orders from SQL Server', sourceKind: 'database' }),
      make(newDataPipeline('copy-system', newId()), { name: 'Customers from Salesforce', sourceKind: 'app', dataVolume: 'small' }),
      make(newDataPipeline('load-files', newId()), { name: 'Partner sales files', dataVolume: 'small' }),
      make(newDataPipeline('transform', newId()), { name: 'Churn reporting tables' }),
      make(newDataPipeline('visual-prep', newId()), { name: 'Marketing list clean-up', frequency: 'weekly' }),
    ],
  };
}
