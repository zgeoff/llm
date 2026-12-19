import { CLIError } from '../cli-error.ts';
import type { PowerShellRunner } from '../windows/types.ts';

// Stop-Process on llama-swap can leave a llama-server or a Strata server behind, so all go. Strata
// serves from a python.exe in its own Terminal folder. The 15 s wait covers a loaded model's exit.
const stopScript = [
  'Get-Process llama-swap, llama-server -ErrorAction SilentlyContinue | Stop-Process -Force',
  String.raw`Get-Process python -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\Strata\terminal\*' } | Stop-Process -Force`,
  'Get-Process strata -ErrorAction SilentlyContinue | Stop-Process -Force',
  '$deadline = (Get-Date).AddSeconds(15)',
  'do { Start-Sleep -Milliseconds 250; $left = @(Get-Process llama-swap, llama-server, strata -ErrorAction SilentlyContinue) } while ($left.Count -gt 0 -and (Get-Date) -lt $deadline)',
  "if ($left.Count -gt 0) { [Console]::Error.WriteLine('still running: ' + (($left | ForEach-Object { $_.ProcessName }) -join ', ')); exit 1 }",
  'exit 0',
].join('\n');

export async function stopLlamaSwap(runPowerShell: PowerShellRunner): Promise<void> {
  const result = await runPowerShell(stopScript);

  if (result.exitCode !== 0) {
    throw new CLIError(`cannot stop llama-swap: ${result.stderr.trim()}`);
  }
}
