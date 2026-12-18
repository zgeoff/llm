import { expect, onTestFinished, test } from 'bun:test';
import { probeTCPPort } from './probe-tcp-port.ts';

test('it reports a port that accepts connections as open', async () => {
  const listener = Bun.listen({ hostname: '127.0.0.1', port: 0, socket: { data: () => {} } });

  onTestFinished(() => {
    listener.stop(true);
  });

  const open = await probeTCPPort(`http://127.0.0.1:${listener.port}`, 1000);

  expect(open).toBe(true);
});

test('it reports a port that nothing listens on as closed', async () => {
  const listener = Bun.listen({ hostname: '127.0.0.1', port: 0, socket: { data: () => {} } });
  const closedPort = listener.port;

  listener.stop(true);

  const open = await probeTCPPort(`http://127.0.0.1:${closedPort}`, 1000);

  expect(open).toBe(false);
});
