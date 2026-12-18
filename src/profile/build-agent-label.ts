import type { Model } from '../catalog/types.ts';

interface AgentLabelOptions {
  readonly modelID: string;
  readonly model: Pick<Model, 'name'>;
  readonly naked: boolean;
}

// The model's name, or its id when it has none, with ` (Naked)` for an agent with no system prompt.
export function buildAgentLabel(options: AgentLabelOptions): string {
  const name = options.model.name ?? options.modelID;

  return options.naked ? `${name} (Naked)` : name;
}
