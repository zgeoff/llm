import { expect, test } from 'bun:test';
import { buildModel } from '../testing/build-model.ts';
import { pickEngineName } from './pick-engine-name.ts';

test.each([
  { backend: 'vulkan' as const, strataConfig: undefined, engine: 'vulkan' },
  { backend: 'rocm' as const, strataConfig: undefined, engine: 'rocm' },
  { backend: 'rocm' as const, strataConfig: String.raw`C:\strata\model.json`, engine: 'strata' },
])('it names $engine for a $backend model', (row) => {
  const model = buildModel({
    backend: row.backend,
    ...(row.strataConfig === undefined ? {} : { strataConfig: row.strataConfig }),
  });

  expect(pickEngineName(model)).toBe(row.engine);
});
