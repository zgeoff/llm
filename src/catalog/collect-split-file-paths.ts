// A GGUF split into parts names each part `<stem>-0000N-of-0000M.gguf`, and llama.cpp loads the
// rest from the first. Every other file stands alone.
const splitPattern = /^(?<stem>.*)-(?<part>\d{5})-of-(?<count>\d{5})\.gguf$/u;

export function collectSplitFilePaths(path: string): string[] {
  const groups = splitPattern.exec(path)?.groups;

  if (groups === undefined) {
    return [path];
  }

  const count = groups['count'] ?? '';

  return Array.from(
    { length: Number(count) },
    (_, index) => `${groups['stem']}-${String(index + 1).padStart(5, '0')}-of-${count}.gguf`,
  );
}

export function isFirstSplitPart(path: string): boolean {
  const groups = splitPattern.exec(path)?.groups;

  return groups === undefined || groups['part'] === '00001';
}
