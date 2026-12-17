import type { Model } from './types.ts';

// The engine that serves a model, for the rows and tables that name it.
export function pickEngineName(model: Model): 'strata' | Model['backend'] {
  return model.strataConfig === undefined ? model.backend : 'strata';
}
