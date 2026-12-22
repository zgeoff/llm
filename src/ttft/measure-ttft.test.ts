import { expect, test } from 'bun:test';
import { createFakeClock } from '@zgeoff/testing/clock';
import { HttpResponse, http } from 'msw';
import { buildEventStreamResponse } from '../testing/build-event-stream-response.ts';
import { network } from '../testing/network.ts';
import { measureTTFT } from './measure-ttft.ts';

function setupTest() {
  const baseURL = 'http://172.28.80.1:8181';
  const clock = createFakeClock();

  return {
    baseURL,
    clock,
    measure: () =>
      measureTTFT({
        baseURL,
        modelID: 'example-model',
        prompt: 'hello',
        maxTokens: 16,
        clock,
      }),
  };
}

test('it measures the first text chunk and the rate of the rest', async () => {
  const ctx = setupTest();

  network.use(
    http.post(`${ctx.baseURL}/v1/chat/completions`, () =>
      buildEventStreamResponse(ctx.clock, [
        { afterMs: 0, line: 'data: {"choices":[{"delta":{"role":"assistant"}}]}' },
        { afterMs: 400, line: 'data: {"choices":[{"delta":{"content":"a"}}]}' },
        { afterMs: 0, line: 'data: {"choices":[{"delta":{"content":"b"}}]}' },
        { afterMs: 1000, line: 'data: {"choices":[],"usage":{"completion_tokens":11}}' },
        { afterMs: 0, line: 'data: [DONE]' },
      ]),
    ),
  );

  const result = await ctx.measure();

  expect(result).toStrictEqual({ ttftMs: 400, completionTokens: 11, tokensPerSecond: 10 });
});

test('it counts text chunks when the server sends no usage', async () => {
  const ctx = setupTest();

  network.use(
    http.post(`${ctx.baseURL}/v1/chat/completions`, () =>
      buildEventStreamResponse(ctx.clock, [
        { afterMs: 100, line: 'data: {"choices":[{"delta":{"content":"a"}}]}' },
        { afterMs: 100, line: 'data: {"choices":[{"delta":{"content":"b"}}]}' },
        { afterMs: 100, line: 'data: {"choices":[{"delta":{"content":"c"}}]}' },
      ]),
    ),
  );

  const result = await ctx.measure();

  expect(result.completionTokens).toBe(3);
  expect(result.tokensPerSecond).toBe(10);
});

test('it rejects when the stream carries no text', async () => {
  const ctx = setupTest();

  network.use(
    http.post(`${ctx.baseURL}/v1/chat/completions`, () =>
      buildEventStreamResponse(ctx.clock, [{ afterMs: 0, line: 'data: [DONE]' }]),
    ),
  );

  await expect(ctx.measure()).rejects.toThrow('example-model streamed no text');
});

test('it rejects when the stream fails after some text', async () => {
  const ctx = setupTest();

  network.use(
    http.post(`${ctx.baseURL}/v1/chat/completions`, () =>
      buildEventStreamResponse(ctx.clock, [
        { afterMs: 100, line: 'data: {"choices":[{"delta":{"content":"a"}}]}' },
        { afterMs: 100, line: 'data: {"error":{"message":"out of memory","code":500}}' },
      ]),
    ),
  );

  await expect(ctx.measure()).rejects.toThrow(
    'example-model failed mid-stream: {"message":"out of memory","code":500}',
  );
});

test('it rejects with the answer when llama-swap refuses', async () => {
  const ctx = setupTest();

  network.use(
    http.post(`${ctx.baseURL}/v1/chat/completions`, () => new HttpResponse('no', { status: 400 })),
  );

  await expect(ctx.measure()).rejects.toThrow('400 no');
});
