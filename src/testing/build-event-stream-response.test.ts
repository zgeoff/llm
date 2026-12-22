import { expect, test } from 'bun:test';
import { createFakeClock } from '@zgeoff/testing/clock';
import { buildEventStreamResponse } from './build-event-stream-response.ts';

test('it streams each line as an event', async () => {
  const response = buildEventStreamResponse(createFakeClock(), [
    { afterMs: 0, line: 'data: one' },
    { afterMs: 0, line: 'data: two' },
  ]);

  expect(response.headers.get('content-type')).toBe('text/event-stream');

  const text = await response.text();

  expect(text).toBe('data: one\n\ndata: two\n\n');
});

test('it moves the clock by the delay of each step', async () => {
  const clock = createFakeClock();

  const response = buildEventStreamResponse(clock, [
    { afterMs: 100, line: 'data: one' },
    { afterMs: 250, line: 'data: two' },
  ]);

  await response.text();

  expect(clock.now()).toBe(350);
});
