import { normalizeColorToken } from './color-utils.js';

export function collectMutationScanRoots(mutations, swatchClass) {
  const roots = [];
  const seen = new Set();

  for (const mutation of mutations) {
    if (isOwnSwatchMutation(mutation, swatchClass)) {
      continue;
    }

    if (mutation.type === 'characterData') {
      addRoot(roots, seen, mutation.target);
      continue;
    }

    const addedNodes = Array.from(mutation.addedNodes || []);

    for (const node of addedNodes) {
      addRoot(roots, seen, node);
    }

    if (addedNodes.length === 0 && (mutation.removedNodes || []).length > 0) {
      addRoot(roots, seen, mutation.target);
    }
  }

  return roots;
}

export function isDecoratedColorTextNode(textNode, swatchClass) {
  const next = textNode?.nextSibling;
  const textColor = normalizeColorToken(textNode?.nodeValue);
  const swatchColor = normalizeColorToken(next?.title);

  return Boolean(
    textColor
      && swatchColor
      && textColor.toLowerCase() === swatchColor.toLowerCase()
      && next
      && next.nodeType === 1
      && next.classList?.contains(swatchClass)
  );
}

export function collectDuplicateSwatchesAfterTextNode(textNode, swatchClass) {
  const color = normalizeColorToken(textNode?.nodeValue);

  if (!color || !isMatchingSwatch(textNode?.nextSibling, swatchClass, color)) {
    return [];
  }

  const duplicates = [];

  for (let node = textNode.nextSibling.nextSibling; isMatchingSwatch(node, swatchClass, color); node = node.nextSibling) {
    duplicates.push(node);
  }

  return duplicates;
}

function addRoot(roots, seen, node) {
  if (!node || seen.has(node)) {
    return;
  }

  seen.add(node);
  roots.push(node);
}

function isMatchingSwatch(node, swatchClass, color) {
  const swatchColor = normalizeColorToken(node?.title);

  return Boolean(
    node
      && node.nodeType === 1
      && node.classList?.contains(swatchClass)
      && swatchColor
      && swatchColor.toLowerCase() === color.toLowerCase()
  );
}

function isOwnSwatchMutation(mutation, swatchClass) {
  return Array.from(mutation.addedNodes || []).some((node) => isSwatchNode(node, swatchClass));
}

function isSwatchNode(node, swatchClass) {
  return Boolean(
    node
      && node.nodeType === 1
      && (
        node.classList?.contains(swatchClass)
        || node.closest?.(`.${swatchClass}`)
      ),
  );
}
