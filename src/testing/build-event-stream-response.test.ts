import { expect, test } from 'bun:test';
import { createFakeClock } from '@zgeoff/testing/clock';
import { buildEventStreamResponse } from './build-event-stream-response.ts';

function setupTest() {
  return { clock: createFakeClock() };
}

test('it streams each line as an event', async () => {
  const ctx = setupTest();

  const response = buildEventStreamResponse(ctx.clock, [
    { afterMs: 0, line: 'data: one' },
    { afterMs: 0, line: 'data: two' },
  ]);

  expect(response.headers.get('content-type')).toBe('text/event-stream');

  const text = await response.text();

  expect(text).toBe('data: one\n\ndata: two\n\n');
});

test('it moves the clock by the delay of each step', async () => {
  const ctx = setupTest();

  const response = buildEventStreamResponse(ctx.clock, [
    { afterMs: 100, line: 'data: one' },
    { afterMs: 250, line: 'data: two' },
  ]);

  await response.text();

  expect(ctx.clock.now()).toBe(350);
});
