import { expect, test } from 'bun:test';
import type { FakePowerShellAnswer } from '../testing/build-fake-powershell.ts';
import { buildFakePowerShell } from '../testing/build-fake-powershell.ts';
import { stopLlamaSwap } from './stop-llama-swap.ts';

function setupTest() {
  const answers: FakePowerShellAnswer[] = [];

  return { answers, powerShell: buildFakePowerShell(answers) };
}

test('it stops llama-swap and every llama-server', async () => {
  const ctx = setupTest();

  await stopLlamaSwap(ctx.powerShell.run);

  expect(ctx.powerShell.scripts[0]).toContain('Get-Process llama-swap, llama-server');
  expect(ctx.powerShell.scripts[0]).toContain('Stop-Process -Force');
});

test('it stops Strata servers and engines, and leaves other Pythons alone', async () => {
  const ctx = setupTest();

  await stopLlamaSwap(ctx.powerShell.run);

  expect(ctx.powerShell.scripts[0]).toContain(String.raw`$_.Path -like '*\Strata\terminal\*'`);
  expect(ctx.powerShell.scripts[0]).toContain('Get-Process strata -ErrorAction SilentlyContinue');
});

test('it decides its exit code from the processes still running, not from Get-Process', async () => {
  const ctx = setupTest();

  await stopLlamaSwap(ctx.powerShell.run);

  expect(ctx.powerShell.scripts[0]).toContain('if ($left.Count -gt 0)');
  expect(ctx.powerShell.scripts[0]?.trimEnd().endsWith('exit 0')).toBe(true);
});

test('it waits up to 15 seconds for the processes to exit', async () => {
  const ctx = setupTest();

  await stopLlamaSwap(ctx.powerShell.run);

  expect(ctx.powerShell.scripts[0]).toContain('$deadline = (Get-Date).AddSeconds(15)');

  expect(ctx.powerShell.scripts[0]).toContain(
    'while ($left.Count -gt 0 -and (Get-Date) -lt $deadline)',
  );
});

test('it rejects when PowerShell fails', async () => {
  const ctx = setupTest();

  ctx.answers.push({
    whenScriptIncludes: 'Stop-Process',
    result: { exitCode: 1, stderr: 'denied' },
  });

  await expect(stopLlamaSwap(ctx.powerShell.run)).rejects.toThrow('cannot stop llama-swap: denied');
});
