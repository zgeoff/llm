import type { FakeClock } from '@zgeoff/testing/clock';
import { HttpResponse } from 'msw';

interface EventStreamStep {
  readonly line: string;
  readonly afterMs: number;
}

// Each step moves the fake clock, once the reader has handled the step before it.
export function buildEventStreamResponse(
  clock: FakeClock,
  steps: readonly EventStreamStep[],
): HttpResponse<ReadableStream<Uint8Array>> {
  const encoder = new TextEncoder();

  let nextStep = 0;

  const body = new ReadableStream<Uint8Array>(
    {
      pull: async (controller) => {
        await new Promise((resolve) => {
          setImmediate(resolve);
        });

        const step = steps[nextStep];

        nextStep += 1;

        if (step === undefined) {
          controller.close();

          return;
        }

        clock.advance(step.afterMs);
        controller.enqueue(encoder.encode(`${step.line}\n\n`));
      },
    },
    { highWaterMark: 0 },
  );

  return new HttpResponse(body, { headers: { 'content-type': 'text/event-stream' } });
}
