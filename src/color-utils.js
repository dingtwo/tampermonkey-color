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

export function normalizeColorToken(token) {
  const color = String(token ?? '').trim();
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

export function findColorTokens(text) {
  const source = String(text ?? '');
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
