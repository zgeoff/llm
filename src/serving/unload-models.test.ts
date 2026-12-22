import { expect, test } from 'bun:test';
import { HttpResponse, http } from 'msw';
import { network } from '../testing/network.ts';
import { unloadModels } from './unload-models.ts';

function setupTest() {
  const baseURL = 'http://172.28.80.1:8181';

  return { baseURL };
}

test('it unloads every model when no id is given', async () => {
  const ctx = setupTest();
  const paths: string[] = [];

  network.use(
    http.post(`${ctx.baseURL}/api/models/unload*`, (info) => {
      paths.push(new URL(info.request.url).pathname);

      return new HttpResponse('OK');
    }),
  );

  await unloadModels(ctx.baseURL, null);

  expect(paths).toStrictEqual(['/api/models/unload']);
});

test('it unloads one model by id', async () => {
  const ctx = setupTest();
  const paths: string[] = [];

  network.use(
    http.post(`${ctx.baseURL}/api/models/unload*`, (info) => {
      paths.push(new URL(info.request.url).pathname);

      return new HttpResponse('OK');
    }),
  );

  await unloadModels(ctx.baseURL, 'example-model');

  expect(paths).toStrictEqual(['/api/models/unload/example-model']);
});

test('it rejects with the answer when llama-swap refuses', async () => {
  const ctx = setupTest();

  network.use(
    http.post(`${ctx.baseURL}/api/models/unload`, () => new HttpResponse('busy', { status: 500 })),
  );

  await expect(unloadModels(ctx.baseURL, null)).rejects.toThrow(
    'llama-swap could not unload its models: 500 busy',
  );
});
