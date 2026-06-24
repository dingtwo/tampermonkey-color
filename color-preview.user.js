// ==UserScript==
// @name         Color Text Preview Swatches
// @namespace    https://example.local/tampermonkey-color
// @version      1.0.3
// @description  Detect color text on web pages and append inline preview swatches next to it.
// @author       Codex
// @match        *://*/*
// @match        file:///*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const SWATCH_CLASS = 'tm-color-preview-swatch';
  const SKIP_SELECTOR = [
    'script',
    'style',
    'noscript',
    'textarea',
    'input',
    'select',
    'option',
    'canvas',
    'svg',
    `[class~="${SWATCH_CLASS}"]`,
  ].join(',');

  const CSS_NAMED_COLORS = new Set([
    'aliceblue',
    'antiquewhite',
    'aqua',
    'aquamarine',
    'azure',
    'beige',
    'bisque',
    'black',
    'blanchedalmond',
    'blue',
    'blueviolet',
    'brown',
    'burlywood',
    'cadetblue',
    'chartreuse',
    'chocolate',
    'coral',
    'cornflowerblue',
    'cornsilk',
    'crimson',
    'cyan',
    'darkblue',
    'darkcyan',
    'darkgoldenrod',
    'darkgray',
    'darkgreen',
    'darkgrey',
    'darkkhaki',
    'darkmagenta',
    'darkolivegreen',
    'darkorange',
    'darkorchid',
    'darkred',
    'darksalmon',
    'darkseagreen',
    'darkslateblue',
    'darkslategray',
    'darkslategrey',
    'darkturquoise',
    'darkviolet',
    'deeppink',
    'deepskyblue',
    'dimgray',
    'dimgrey',
    'dodgerblue',
    'firebrick',
    'floralwhite',
    'forestgreen',
    'fuchsia',
    'gainsboro',
    'ghostwhite',
    'gold',
    'goldenrod',
    'gray',
    'green',
    'greenyellow',
    'grey',
    'honeydew',
    'hotpink',
    'indianred',
    'indigo',
    'ivory',
    'khaki',
    'lavender',
    'lavenderblush',
    'lawngreen',
    'lemonchiffon',
    'lightblue',
    'lightcoral',
    'lightcyan',
    'lightgoldenrodyellow',
    'lightgray',
    'lightgreen',
    'lightgrey',
    'lightpink',
    'lightsalmon',
    'lightseagreen',
    'lightskyblue',
    'lightslategray',
    'lightslategrey',
    'lightsteelblue',
    'lightyellow',
    'lime',
    'limegreen',
    'linen',
    'magenta',
    'maroon',
    'mediumaquamarine',
    'mediumblue',
    'mediumorchid',
    'mediumpurple',
    'mediumseagreen',
    'mediumslateblue',
    'mediumspringgreen',
    'mediumturquoise',
    'mediumvioletred',
    'midnightblue',
    'mintcream',
    'mistyrose',
    'moccasin',
    'navajowhite',
    'navy',
    'oldlace',
    'olive',
    'olivedrab',
    'orange',
    'orangered',
    'orchid',
    'palegoldenrod',
    'palegreen',
    'paleturquoise',
    'palevioletred',
    'papayawhip',
    'peachpuff',
    'peru',
    'pink',
    'plum',
    'powderblue',
    'purple',
    'rebeccapurple',
    'red',
    'rosybrown',
    'royalblue',
    'saddlebrown',
    'salmon',
    'sandybrown',
    'seagreen',
    'seashell',
    'sienna',
    'silver',
    'skyblue',
    'slateblue',
    'slategray',
    'slategrey',
    'snow',
    'springgreen',
    'steelblue',
    'tan',
    'teal',
    'thistle',
    'tomato',
    'transparent',
    'turquoise',
    'violet',
    'wheat',
    'white',
    'whitesmoke',
    'yellow',
    'yellowgreen',
  ]);

  const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const COLOR_CANDIDATE_PATTERN = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)|\b[a-z]+\b/gi;

  const pendingRoots = new Set();
  let pendingScan = false;
  let observer = null;

  start();

  function start() {
    const boot = () => {
      injectStyle();
      installObserver();
      scheduleFullScanBursts();
    };

    if (document.body) {
      boot();
    } else {
      document.addEventListener('DOMContentLoaded', boot, { once: true });
    }

    window.addEventListener('load', scheduleFullScanBursts);
    document.addEventListener('turbo:load', scheduleFullScanBursts);
    document.addEventListener('turbo:render', scheduleFullScanBursts);
    document.addEventListener('pjax:end', scheduleFullScanBursts);
  }

  function installObserver() {
    if (observer || !document.body) {
      return;
    }

    observer = new MutationObserver((mutations) => {
      scheduleScan(...collectMutationScanRoots(mutations, SWATCH_CLASS));
    });

    observer.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  function scheduleFullScanBursts() {
    for (const delay of [0, 100, 500, 1500, 3000]) {
      window.setTimeout(() => {
        injectStyle();
        installObserver();
        scheduleScan(document.body);
      }, delay);
    }
  }

  function scheduleScan(...roots) {
    for (const root of roots) {
      if (root) {
        pendingRoots.add(root);
      }
    }

    if (pendingScan || pendingRoots.size === 0) {
      return;
    }

    pendingScan = true;
    window.setTimeout(() => {
      pendingScan = false;

      const rootsToScan = Array.from(pendingRoots);
      pendingRoots.clear();

      for (const root of rootsToScan) {
        if (root.nodeType === Node.TEXT_NODE && !root.parentElement) {
          continue;
        }

        scanSubtree(root);
      }
    }, 100);
  }

  function scanSubtree(root) {
    if (!root || shouldSkipNode(root)) {
      return;
    }

    if (root.nodeType === Node.TEXT_NODE) {
      if (isDecoratedColorTextNode(root, SWATCH_CLASS)) {
        removeDuplicateSwatchesAfterTextNode(root, SWATCH_CLASS);
        return;
      }

      decorateTextNode(root);
      return;
    }

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(textNode) {
          if (!textNode.nodeValue.trim() || shouldSkipNode(textNode)) {
            return NodeFilter.FILTER_REJECT;
          }

          if (isDecoratedColorTextNode(textNode, SWATCH_CLASS)) {
            removeDuplicateSwatchesAfterTextNode(textNode, SWATCH_CLASS);
            return NodeFilter.FILTER_REJECT;
          }

          return findColorTokens(textNode.nodeValue).length
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT;
        },
      },
    );

    const nodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      nodes.push(node);
    }

    for (const node of nodes) {
      decorateTextNode(node);
    }
  }

  function decorateTextNode(textNode) {
    const matches = findColorTokens(textNode.nodeValue);

    if (matches.length === 0 || shouldSkipNode(textNode)) {
      return;
    }

    if (isDecoratedColorTextNode(textNode, SWATCH_CLASS)) {
      removeDuplicateSwatchesAfterTextNode(textNode, SWATCH_CLASS);
      return;
    }

    const fragment = document.createDocumentFragment();
    let cursor = 0;

    for (const match of matches) {
      if (match.index > cursor) {
        fragment.append(document.createTextNode(textNode.nodeValue.slice(cursor, match.index)));
      }

      fragment.append(document.createTextNode(match.text));
      fragment.append(createSwatch(match.color));
      cursor = match.index + match.text.length;
    }

    if (cursor < textNode.nodeValue.length) {
      fragment.append(document.createTextNode(textNode.nodeValue.slice(cursor)));
    }

    textNode.parentNode.replaceChild(fragment, textNode);
  }

  function createSwatch(color) {
    const swatch = document.createElement('span');
    swatch.className = SWATCH_CLASS;
    swatch.style.backgroundColor = color;
    swatch.title = color;
    swatch.setAttribute('aria-label', `Color preview: ${color}`);
    swatch.setAttribute('role', 'img');
    return swatch;
  }

  function shouldSkipNode(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return !element || Boolean(element.closest(SKIP_SELECTOR)) || element.isContentEditable;
  }

  function collectMutationScanRoots(mutations, swatchClass) {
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

  function isDecoratedColorTextNode(textNode, swatchClass) {
    const next = textNode && textNode.nextSibling;
    const textColor = normalizeColorToken(textNode && textNode.nodeValue);
    const swatchColor = normalizeColorToken(next && next.title);

    return Boolean(
      textColor
        && swatchColor
        && textColor.toLowerCase() === swatchColor.toLowerCase()
        && next
        && next.nodeType === Node.ELEMENT_NODE
        && next.classList.contains(swatchClass)
    );
  }

  function removeDuplicateSwatchesAfterTextNode(textNode, swatchClass) {
    const color = normalizeColorToken(textNode && textNode.nodeValue);

    if (!color || !isMatchingSwatch(textNode && textNode.nextSibling, swatchClass, color)) {
      return;
    }

    for (let node = textNode.nextSibling.nextSibling; isMatchingSwatch(node, swatchClass, color);) {
      const next = node.nextSibling;
      node.remove();
      node = next;
    }
  }

  function addRoot(roots, seen, node) {
    if (!node || seen.has(node)) {
      return;
    }

    seen.add(node);
    roots.push(node);
  }

  function isOwnSwatchMutation(mutation, swatchClass) {
    return Array.from(mutation.addedNodes || []).some((node) => isSwatchNode(node, swatchClass));
  }

  function isSwatchNode(node, swatchClass) {
    return Boolean(
      node
        && node.nodeType === Node.ELEMENT_NODE
        && (
          node.classList.contains(swatchClass)
          || node.closest(`.${swatchClass}`)
        ),
    );
  }

  function isMatchingSwatch(node, swatchClass, color) {
    const swatchColor = normalizeColorToken(node && node.title);

    return Boolean(
      node
        && node.nodeType === Node.ELEMENT_NODE
        && node.classList.contains(swatchClass)
        && swatchColor
        && swatchColor.toLowerCase() === color.toLowerCase()
    );
  }

  function normalizeColorToken(token) {
    const color = String(token || '').trim();
    const lower = color.toLowerCase();

    if (HEX_COLOR_PATTERN.test(color)) {
      return color;
    }

    if (isRgbFunction(lower) || isHslFunction(lower)) {
      return color;
    }

    if (CSS_NAMED_COLORS.has(lower)) {
      return lower;
    }

    return null;
  }

  function findColorTokens(text) {
    const source = String(text || '');
    const results = [];

    for (const match of source.matchAll(COLOR_CANDIDATE_PATTERN)) {
      const color = normalizeColorToken(match[0]);

      if (color) {
        results.push({
          text: match[0],
          color,
          index: match.index,
        });
      }
    }

    return results;
  }

  function isRgbFunction(color) {
    const match = /^(rgba?)\((.*)\)$/.exec(color);

    if (!match) {
      return false;
    }

    const parts = splitColorFunctionArguments(match[2]);
    const alphaRequired = match[1] === 'rgba';

    if (parts.length !== (alphaRequired ? 4 : 3)) {
      return false;
    }

    return parts.slice(0, 3).every(isRgbComponent) && (!alphaRequired || isAlpha(parts[3]));
  }

  function isHslFunction(color) {
    const match = /^(hsla?)\((.*)\)$/.exec(color);

    if (!match) {
      return false;
    }

    const parts = splitColorFunctionArguments(match[2]);
    const alphaRequired = match[1] === 'hsla';

    if (parts.length !== (alphaRequired ? 4 : 3)) {
      return false;
    }

    return isHue(parts[0])
      && isPercentage(parts[1])
      && isPercentage(parts[2])
      && (!alphaRequired || isAlpha(parts[3]));
  }

  function splitColorFunctionArguments(body) {
    if (body.includes(',')) {
      return body.split(',').map((part) => part.trim()).filter(Boolean);
    }

    const [componentBody, alpha] = body.split('/').map((part) => part.trim());
    const parts = componentBody.split(/\s+/).filter(Boolean);

    if (alpha) {
      parts.push(alpha);
    }

    return parts;
  }

  function isRgbComponent(value) {
    if (isPercentage(value)) {
      return true;
    }

    return isNumberInRange(value, 0, 255);
  }

  function isAlpha(value) {
    if (isPercentage(value)) {
      return true;
    }

    return isNumberInRange(value, 0, 1);
  }

  function isHue(value) {
    return /^[-+]?(?:\d+|\d*\.\d+)(?:deg|rad|turn|grad)?$/i.test(value);
  }

  function isPercentage(value) {
    if (!/^-?(?:\d+|\d*\.\d+)%$/.test(value)) {
      return false;
    }

    return isNumberInRange(value.slice(0, -1), 0, 100);
  }

  function isNumberInRange(value, min, max) {
    if (!/^-?(?:\d+|\d*\.\d+)$/.test(value)) {
      return false;
    }

    const number = Number(value);
    return Number.isFinite(number) && number >= min && number <= max;
  }

  function injectStyle() {
    if (document.getElementById('tm-color-preview-style')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'tm-color-preview-style';
    style.textContent = `
      .${SWATCH_CLASS} {
        display: inline-block;
        width: 0.9em;
        height: 0.9em;
        margin: 0 0.22em;
        vertical-align: -0.08em;
        border: 1px solid rgba(0, 0, 0, 0.35);
        border-radius: 2px;
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45);
        background-clip: padding-box;
      }
    `;
    document.head.append(style);
  }
})();
