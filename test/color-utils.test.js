import test from 'node:test';
import assert from 'node:assert/strict';

import {
  findColorTokens,
  normalizeColorToken,
} from '../src/color-utils.js';

test('normalizes common CSS color syntaxes', () => {
  assert.equal(normalizeColorToken('#fff'), '#fff');
  assert.equal(normalizeColorToken('#112233'), '#112233');
  assert.equal(normalizeColorToken('#112233aa'), '#112233aa');
  assert.equal(normalizeColorToken('rgb(255, 0, 128)'), 'rgb(255, 0, 128)');
  assert.equal(normalizeColorToken('rgba(255, 0, 128, 0.5)'), 'rgba(255, 0, 128, 0.5)');
  assert.equal(normalizeColorToken('hsl(210, 50%, 40%)'), 'hsl(210, 50%, 40%)');
  assert.equal(normalizeColorToken('rebeccapurple'), 'rebeccapurple');
});

test('rejects invalid or ambiguous color-like text', () => {
  assert.equal(normalizeColorToken('#12'), null);
  assert.equal(normalizeColorToken('#abcdex'), null);
  assert.equal(normalizeColorToken('rgb(300, 0, 0)'), null);
  assert.equal(normalizeColorToken('rgba(0, 0, 0, 2)'), null);
  assert.equal(normalizeColorToken('hsl(120, 50, 50%)'), null);
  assert.equal(normalizeColorToken('border'), null);
});

test('finds color tokens inside natural text', () => {
  assert.deepEqual(findColorTokens('primary #0f0 and rgb(10, 20, 30), bad #12'), [
    { text: '#0f0', color: '#0f0', index: 8 },
    { text: 'rgb(10, 20, 30)', color: 'rgb(10, 20, 30)', index: 17 },
  ]);
});
