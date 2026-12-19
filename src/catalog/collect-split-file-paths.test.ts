import { expect, test } from 'bun:test';
import { collectSplitFilePaths, isFirstSplitPart } from './collect-split-file-paths.ts';

test.each([
  ['model.gguf', ['model.gguf']],
  ['Q4/model-00001-of-00001.gguf', ['Q4/model-00001-of-00001.gguf']],
  [
    'Q4/model-00001-of-00002.gguf',
    ['Q4/model-00001-of-00002.gguf', 'Q4/model-00002-of-00002.gguf'],
  ],
  [
    'model-Q8_0-00001-of-00003.gguf',
    [
      'model-Q8_0-00001-of-00003.gguf',
      'model-Q8_0-00002-of-00003.gguf',
      'model-Q8_0-00003-of-00003.gguf',
    ],
  ],
  ['model-00001-of-00002.bin', ['model-00001-of-00002.bin']],
])('#collectSplitFilePaths lists every part of %s', (path, expected) => {
  expect(collectSplitFilePaths(path)).toStrictEqual(expected);
});

test.each([
  ['model.gguf', true],
  ['model-00001-of-00002.gguf', true],
  ['model-00002-of-00002.gguf', false],
])('#isFirstSplitPart says %s is a first part: %p', (path, expected) => {
  expect(isFirstSplitPart(path)).toBe(expected);
});
