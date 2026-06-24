import test from 'node:test';
import assert from 'node:assert/strict';

import {
  collectMutationScanRoots,
  collectDuplicateSwatchesAfterTextNode,
  isDecoratedColorTextNode,
} from '../src/mutation-utils.js';

const SWATCH_CLASS = 'tm-color-preview-swatch';

test('collects roots for dynamic text and subtree changes', () => {
  const container = fakeElement('container');
  const textNode = fakeText('#0969da');
  const addedNode = fakeElement('added');

  assert.deepEqual(
    collectMutationScanRoots([
      { type: 'characterData', target: textNode },
      { type: 'childList', target: container, addedNodes: [addedNode], removedNodes: [] },
      { type: 'childList', target: container, addedNodes: [], removedNodes: [fakeElement('old')] },
    ], SWATCH_CLASS),
    [textNode, addedNode, container],
  );
});

test('ignores mutations caused by inserted swatches', () => {
  const container = fakeElement('container');
  const swatch = fakeElement('swatch', [SWATCH_CLASS]);
  const textNode = fakeText('#0969da');

  assert.deepEqual(
    collectMutationScanRoots([
      { type: 'childList', target: container, addedNodes: [textNode, swatch], removedNodes: [] },
    ], SWATCH_CLASS),
    [],
  );
});

test('rescans content when a renderer removes an old swatch and inserts fresh text', () => {
  const container = fakeElement('container');
  const oldSwatch = fakeElement('old-swatch', [SWATCH_CLASS]);
  const newText = fakeText('#0969da');

  assert.deepEqual(
    collectMutationScanRoots([
      { type: 'childList', target: container, addedNodes: [newText], removedNodes: [oldSwatch] },
    ], SWATCH_CLASS),
    [newText],
  );
});

test('detects text nodes that already have a matching swatch', () => {
  const swatch = fakeElement('swatch', [SWATCH_CLASS]);
  swatch.title = '#0969da';

  const textNode = fakeText('#0969da');
  textNode.nextSibling = swatch;

  assert.equal(isDecoratedColorTextNode(textNode, SWATCH_CLASS), true);
  assert.equal(isDecoratedColorTextNode(fakeText('#0969da'), SWATCH_CLASS), false);
});

test('detects decorated named colors case-insensitively', () => {
  const swatch = fakeElement('swatch', [SWATCH_CLASS]);
  swatch.title = 'yellow';

  const textNode = fakeText('Yellow');
  textNode.nextSibling = swatch;

  assert.equal(isDecoratedColorTextNode(textNode, SWATCH_CLASS), true);
});

test('collects duplicate swatches after an already decorated color', () => {
  const firstSwatch = fakeElement('first-swatch', [SWATCH_CLASS]);
  firstSwatch.title = 'yellow';
  const duplicateSwatch = fakeElement('duplicate-swatch', [SWATCH_CLASS]);
  duplicateSwatch.title = 'yellow';
  const otherNode = fakeElement('other');

  const textNode = fakeText('Yellow');
  textNode.nextSibling = firstSwatch;
  firstSwatch.nextSibling = duplicateSwatch;
  duplicateSwatch.nextSibling = otherNode;

  assert.deepEqual(collectDuplicateSwatchesAfterTextNode(textNode, SWATCH_CLASS), [duplicateSwatch]);
});

function fakeText(value) {
  return {
    nodeType: 3,
    nodeValue: value,
    nextSibling: null,
  };
}

function fakeElement(name, classNames = []) {
  return {
    nodeType: 1,
    name,
    title: '',
    nextSibling: null,
    classList: {
      contains(className) {
        return classNames.includes(className);
      },
    },
    closest(selector) {
      return selector === `.${SWATCH_CLASS}` && classNames.includes(SWATCH_CLASS) ? this : null;
    },
  };
}
