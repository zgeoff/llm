// True when a TCP connection to the URL's host and port opens within the time limit. Windows
// Firewall drops a connection to a closed port on the host instead of refusing it, so without the
// limit a caller waits until the OS gives up.
export function probeTCPPort(url: string, timeoutMs: number): Promise<boolean> {
  const target = new URL(url);

  return Promise.race([
    openConnection(target.hostname, Number(target.port)),
    waitForTimeout(timeoutMs),
  ]);
}

async function openConnection(hostname: string, port: number): Promise<boolean> {
  try {
    const socket = await Bun.connect({ hostname, port, socket: { data: () => {} } });

    socket.end();

    return true;
  } catch {
    return false;
  }
}

async function waitForTimeout(timeoutMs: number): Promise<boolean> {
  await Bun.sleep(timeoutMs);

  return false;
}
