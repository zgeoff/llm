import { expect, test } from 'bun:test';
import { buildModel } from '../testing/build-model.ts';
import { buildAgentLabel } from './build-agent-label.ts';

test('it labels an agent with the model name', () => {
  const label = buildAgentLabel({
    modelID: 'example-model',
    model: buildModel({ name: 'Example 9B' }),
    naked: false,
  });

  expect(label).toBe('Example 9B');
});

test('it adds (Naked) for an agent with no system prompt', () => {
  const label = buildAgentLabel({
    modelID: 'example-model',
    model: buildModel({ name: 'Example 9B' }),
    naked: true,
  });

  expect(label).toBe('Example 9B (Naked)');
});

test('it falls back to the model id when the entry has no name', () => {
  const label = buildAgentLabel({ modelID: 'example-model', model: buildModel(), naked: false });

  expect(label).toBe('example-model');
});
