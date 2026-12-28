/* -------------------------------------------------------------------------------------------------
 * Formatting
 * -----------------------------------------------------------------------------------------------*/

type Locale = Intl.LocalesArgument | undefined;
type Format = Intl.NumberFormatOptions | undefined;

// Creating a formatter is slow, and parsing needs several of them on each keystroke
const formatterCache = /* @__PURE__ */ new Map<string, Intl.NumberFormat>();

function getFormatter(locale: Locale, format: Format) {
  const cacheKey = JSON.stringify([String(locale ?? ''), format]);
  let formatter = formatterCache.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, format);
    formatterCache.set(cacheKey, formatter);
  }
  return formatter;
}

function formatNumber(value: number | null, locale: Locale, format: Format) {
  return value === null ? '' : getFormatter(locale, format).format(value);
}

/**
 * Multiplies by a power of 10 without floating-point error.
 */
function shiftDecimal(value: number, places: number) {
  if (places === 0) {
    return value;
  }
  const [coefficient, exponent = '0'] = String(value).split('e');
  return Number(`${coefficient}e${Number(exponent) + places}`);
}

/* -------------------------------------------------------------------------------------------------
 * Characters
 * -----------------------------------------------------------------------------------------------*/

const DIGIT_REGEX = /[\p{Nd}零〇一二三四五六七八九]/u;
const NATIVE_DIGIT_REGEX = /(?![0-9])[\p{Nd}零〇一二三四五六七八九]/u;
// Both forms of zero come first, so a digit is its index minus one
const HAN_DIGITS = '零〇一二三四五六七八九';

/**
 * Replaces the variants of a character with a single one, so that text can be
 * compared with what the locale displays. Invisible characters are removed, such
 * as the left-to-right marks that some locales add around signs.
 */
function normalizeCharacter(character: string) {
  if (character >= ' ' && character <= '~') {
    return character;
  }
  if (/\p{Cf}/u.test(character)) {
    return '';
  }
  if (/\p{Zs}/u.test(character)) {
    return ' ';
  }
  if (/[−－‒–—﹣]/.test(character)) {
    return '-';
  }
  if (/[＋﹢]/.test(character)) {
    return '+';
  }
  if (/[٪％﹪]/.test(character)) {
    return '%';
  }
  if (character === '؉') {
    return '‰';
  }
  if (character === '’') {
    return "'";
  }
  if (character === '．') {
    return '.';
  }
  if (character === '，') {
    return ',';
  }

  const hanIndex = HAN_DIGITS.indexOf(character);
  if (hanIndex !== -1) {
    return String(Math.max(hanIndex - 1, 0));
  }
  if (/\p{Nd}/u.test(character)) {
    // The digits of every other numbering system are consecutive
    const codePoint = character.codePointAt(0)!;
    let zeroCodePoint = codePoint;
    while (/\p{Nd}/u.test(String.fromCodePoint(zeroCodePoint - 1))) {
      zeroCodePoint--;
    }
    return String((codePoint - zeroCodePoint) % 10);
  }
  return character;
}

function normalizeText(text: string) {
  return Array.from(text, normalizeCharacter).join('');
}

/**
 * Ignores the case of a text without changing its length.
 */
function foldCase(text: string) {
  return Array.from(text, (character) => {
    // Sigma has two lowercase forms in Greek, but only one in uppercase
    const lowerCase = character.toUpperCase().toLowerCase();
    return lowerCase.length === character.length ? lowerCase : character;
  }).join('');
}

function isDigit(character: string | undefined) {
  return character !== undefined && character >= '0' && character <= '9';
}

/* -------------------------------------------------------------------------------------------------
 * Grammar
 * -----------------------------------------------------------------------------------------------*/

/**
 * - `'unit'`: A unit or currency.
 * - `'compact'`: A suffix in compact notation, such as `K`.
 * - `'literal'`: Any other text that the format displays, such as `de` in
 *   `1 millón de euros`.
 */
type LabelKind = 'unit' | 'compact' | 'literal';

interface Label {
  kind: LabelKind;
  text: string;
  foldedText: string;
  /**
   * The power of 10 that a compact label stands for. This is `null` if it has
   * several meanings.
   */
  exponent: number | null;
  /**
   * Whether the label means something else in another case, e.g. `m` for meters
   * and `M` for millions.
   */
  isCaseSensitive: boolean;
}

interface Separators {
  groups: string[];
  decimals: string[];
}

interface LabelPlacement {
  /** The most labels of this kind that the format displays at once. */
  maxCount: number;
  isBeforeNumber: boolean;
  isAfterNumber: boolean;
}

/**
 * The parts that text can have in a locale and format.
 */
interface Grammar {
  labels: Label[];
  placements: Record<LabelKind, LabelPlacement>;
  /** Text without digits, such as "two days" in Arabic, and the number it means. */
  words: Map<string, number>;
  exponentSeparators: string[];
  /** The separators for the locale's own digits. */
  nativeSeparators: Separators;
  /** The separators for the digits from 0 to 9. */
  latinSeparators: Separators;
  hasSpaces: boolean;
  hasPercentSign: boolean;
  hasParentheses: boolean;
  /** Whether numbers are displayed as they are, and not multiplied by 100. */
  isPercentUnit: boolean;
  isPercentStyle: boolean;
}

// The first two find the separators in locales that only group large numbers or
// that abbreviate millions. The rest find the plural forms of units and
// currency names.
const SAMPLE_NUMBERS = [
  1111111.1, 11111.1, 0, 1, 2, 3, 5, 6, 7, 11, 21, 100, 0.02, 1.01, 1.5, 1.49, 1e6,
];
// These find the plural forms of compact labels, and are short enough to not be
// rounded by them.
const COMPACT_SAMPLE_COEFFICIENTS = [1, 2, 3, 5, 6, 7, 11, 21, 100, 1.1, 1.2, 1.5];
const COMPACT_SAMPLE_EXPONENTS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

/**
 * Finds the labels that compact notation uses and the power of 10 that each one
 * stands for.
 */
function readCompactExponents(locale: Locale, format: Format) {
  const exponents = new Map<string, number | null>();
  if (format?.notation !== 'compact') {
    return exponents;
  }

  // Leaves out the options that round the samples. Percentages are formatted as
  // decimals since they'd be multiplied by 100.
  const { style, currency, currencyDisplay, unit, unitDisplay, compactDisplay } = format;
  const formatter = getFormatter(locale, {
    style: style === 'percent' ? 'decimal' : style,
    currency,
    currencyDisplay,
    unit,
    unitDisplay,
    notation: 'compact',
    compactDisplay,
    numberingSystem: 'latn',
    useGrouping: false,
  });

  for (const sampleExponent of COMPACT_SAMPLE_EXPONENTS) {
    for (const coefficient of COMPACT_SAMPLE_COEFFICIENTS) {
      const sample = shiftDecimal(coefficient, sampleExponent);
      const labels: string[] = [];
      let displayedNumber = '';
      for (const { type, value } of formatter.formatToParts(sample)) {
        if (type === 'compact') {
          labels.push(normalizeText(value).trim());
        } else if (type === 'integer' || type === 'fraction') {
          displayedNumber += value;
        } else if (type === 'decimal') {
          displayedNumber += '.';
        }
      }

      // Burmese combines labels, which are also used separately
      const [label] = labels;
      if (label === undefined || labels.length > 1) {
        continue;
      }
      // There is no number if the label includes it, e.g. `mille` in French
      const exponent = Math.round(Math.log10(sample / Number(displayedNumber || 1)));
      const isAmbiguous = exponents.has(label) && exponents.get(label) !== exponent;
      exponents.set(label, isAmbiguous ? null : exponent);
    }
  }
  return exponents;
}

function readSeparators(
  locale: Locale,
  format: Format,
  numberingSystem = format?.numberingSystem,
): Separators {
  const groups = new Set<string>();
  const decimals = new Set<string>();
  function readParts(formatter: Intl.NumberFormat, samples: number[]) {
    for (const sample of samples) {
      for (const { type, value } of formatter.formatToParts(sample)) {
        if (type === 'group') {
          groups.add(normalizeText(value));
        } else if (type === 'decimal') {
          decimals.add(normalizeText(value));
        }
      }
    }
  }

  readParts(getFormatter(locale, { ...format, numberingSystem }), SAMPLE_NUMBERS);
  const [displayGroup] = groups;

  // Grouped and fractional numbers can be entered even if the format doesn't
  // display them. Currencies can have their own separators, so those come first.
  if (format?.style === 'currency') {
    const { style, currency, currencyDisplay } = format;
    const currencyFormatter = getFormatter(locale, {
      style,
      currency,
      currencyDisplay,
      numberingSystem,
      minimumFractionDigits: 1,
      useGrouping: true,
    });
    readParts(currencyFormatter, SAMPLE_NUMBERS);
  }
  readParts(getFormatter(locale, { numberingSystem, useGrouping: true }), SAMPLE_NUMBERS);

  // The same character can be a group in one of these formats and a decimal in
  // another, in which case it's read how this format displays it. Dots are only
  // groups if they are displayed, since every keyboard has one for decimals.
  if (displayGroup !== undefined) {
    decimals.delete(displayGroup);
  }
  for (const group of Array.from(groups)) {
    if (group !== displayGroup && (group === '.' || decimals.has(group))) {
      groups.delete(group);
    }
  }

  // Arabic keyboards don't always have the Arabic decimal separator
  const otherDecimals = decimals.has('٫') ? ['.', ',', '،'] : ['.', '٫'];
  for (const decimal of otherDecimals) {
    if (!groups.has(decimal)) {
      decimals.add(decimal);
    }
  }
  if (!decimals.has('٬')) {
    groups.add('٬');
  }
  return { groups: Array.from(groups), decimals: Array.from(decimals) };
}

/**
 * Finds the parts that a format displays by formatting sample numbers.
 */
function readGrammar(locale: Locale, format: Format): Grammar {
  const isCompact = format?.notation === 'compact';
  const isExponential = format?.notation === 'scientific' || format?.notation === 'engineering';
  const formatter = getFormatter(locale, format);
  const labels: Label[] = [];
  const words = new Map<string, number>();
  const exponentSeparators = new Set<string>(isExponential ? ['e'] : []);
  const placements: Grammar['placements'] = {
    unit: { maxCount: 1, isBeforeNumber: false, isAfterNumber: false },
    compact: { maxCount: 1, isBeforeNumber: false, isAfterNumber: false },
    literal: { maxCount: 1, isBeforeNumber: false, isAfterNumber: false },
  };
  let hasSpaces = false;

  function addLabel(kind: LabelKind, text: string, exponent: number | null = null) {
    if (text !== '' && !labels.some((label) => label.kind === kind && label.text === text)) {
      const foldedText = foldCase(text);
      labels.push({ kind, text, foldedText, exponent, isCaseSensitive: false });
    }
  }

  const samples = [...SAMPLE_NUMBERS];
  if (isCompact) {
    samples.push(...COMPACT_SAMPLE_EXPONENTS.map((exponent) => 10 ** exponent));
  }
  for (const sample of samples) {
    const parts = formatter.formatToParts(sample);
    const numberIndex = parts.findIndex(({ type }) => type === 'integer');
    const counts: Record<LabelKind, number> = { unit: 0, compact: 0, literal: 0 };

    for (let index = 0; index < parts.length; index++) {
      const { type, value } = parts[index]!;
      const text = normalizeText(value);
      hasSpaces ||= text.includes(' ');

      let kind: LabelKind;
      if (type === 'unit' || type === 'currency') {
        kind = 'unit';
      } else if (type === 'compact') {
        kind = 'compact';
      } else if (type === 'literal' && !/^[\s()]*$/.test(text)) {
        kind = 'literal';
      } else {
        if (type === 'exponentSeparator') {
          exponentSeparators.add(foldCase(text).trim());
        }
        continue;
      }

      // The exponents of compact labels are added separately
      if (kind !== 'compact') {
        addLabel(kind, text.trim());
      }
      counts[kind]++;
      const placement = placements[kind];
      placement.maxCount = Math.max(placement.maxCount, counts[kind]);
      placement.isBeforeNumber ||= index < numberIndex;
      placement.isAfterNumber ||= index > numberIndex;
    }

    if (numberIndex === -1 && Number.isInteger(sample)) {
      const text = normalizeText(formatter.format(sample)).trim();
      if (!words.has(text)) {
        words.set(text, sample);
      }
    }
  }
  for (const [label, exponent] of Array.from(readCompactExponents(locale, format))) {
    addLabel('compact', label, exponent);
  }

  for (const label of labels) {
    label.isCaseSensitive = labels.some(
      ({ kind, text, foldedText, exponent }) =>
        foldedText === label.foldedText &&
        text !== label.text &&
        (kind !== label.kind || exponent !== label.exponent),
    );
  }

  return {
    labels,
    placements,
    words,
    exponentSeparators: Array.from(exponentSeparators),
    nativeSeparators: readSeparators(locale, format),
    latinSeparators: readSeparators(locale, format, 'latn'),
    hasSpaces,
    hasPercentSign: format?.style === 'percent' || format?.unit === 'percent',
    hasParentheses: format?.currencySign === 'accounting',
    isPercentUnit: format?.style === 'unit' && format.unit === 'percent',
    isPercentStyle: format?.style === 'percent',
  };
}

const grammarCache = /* @__PURE__ */ new WeakMap<Intl.NumberFormat, Grammar>();

function getGrammar(locale: Locale, format: Format) {
  const formatter = getFormatter(locale, format);
  let grammar = grammarCache.get(formatter);
  if (!grammar) {
    grammar = readGrammar(locale, format);
    grammarCache.set(formatter, grammar);
  }
  return grammar;
}

/* -------------------------------------------------------------------------------------------------
 * Reading
 *
 * Text is split into the parts of the grammar, and it's only read as a number if
 * no character is left over. Otherwise it could be anything that includes a
 * number, such as a date or an amount in another unit.
 * -----------------------------------------------------------------------------------------------*/

interface Token {
  kind: LabelKind | 'space' | 'minus' | 'plus' | 'open' | 'close' | 'percent' | 'permille';
  start: number;
  end: number;
  isAfterNumber: boolean;
  exponent?: number | null | undefined;
  /** Whether this is only part of a label, which is being typed or deleted. */
  isFragment?: boolean | undefined;
  /** Whether the label is displayed in another case, e.g. `usd` for `USD`. */
  isOtherCase?: boolean | undefined;
}

interface NumberToken {
  end: number;
  /** The number in a form that `Number` can convert. Empty if it has no digits. */
  text: string;
  /** Whether nothing is missing or out of place, such as the digits of an exponent. */
  isComplete: boolean;
}

interface Reading {
  tokens: Token[];
  /** `null` if there is no number yet, or if there are several it could be. */
  value: number | null;
  isComplete: boolean;
}

/**
 * How strictly groups are read:
 *
 * - `'edited'`: They can be anywhere, since the text is grouped until the user is
 *   done editing it.
 * - `'exact'`: They need to have the right number of digits.
 * - `'required'`: There also has to be at least one, and a decimal or another
 *   group so that it can't be a decimal itself.
 * - `'inferred'`: The same as `required`, or a decimal that can't be a group.
 */
type Grouping = 'edited' | 'exact' | 'required' | 'inferred';

interface ReadOptions {
  separators: Separators;
  grouping: Grouping;
  exponentSeparators: string[];
  hasPercentSign: boolean;
  allowsFragments?: boolean | undefined;
  allowsNegative?: boolean | undefined;
  allowsSpaces?: boolean | undefined;
}

// The separators that text from another locale can have. Apostrophes are left out
// since they are only used in a few, and are also used for feet and minutes.
const FOREIGN_SEPARATORS: Separators[] = [
  { groups: [','], decimals: ['.'] },
  { groups: ['.'], decimals: [','] },
  { groups: [' '], decimals: ['.', ','] },
];

function hasExactGroups(integer: string, groupLengths: number[]) {
  const firstLength = groupLengths[0] ?? 0;
  const lastLength = groupLengths[groupLengths.length - 1];
  return (
    !integer.startsWith('0') &&
    firstLength >= 1 &&
    firstLength <= 3 &&
    lastLength === 3 &&
    // Groups have 2 digits in India, except for the last one
    groupLengths.slice(1).every((length) => length === 2 || length === 3)
  );
}

/**
 * Reads the number that starts at an index, with and without an exponent.
 */
function readNumber(text: string, start: number, options: ReadOptions): NumberToken[] {
  const { groups, decimals } = options.separators;
  const usedGroups = new Set<string>();
  const groupLengths = [0];
  let integer = '';
  let fraction: string | undefined;
  let hasMisplacedGroup = false;
  let index = start;
  for (; index < text.length; index++) {
    const character = text[index]!;
    if (isDigit(character)) {
      if (fraction === undefined) {
        integer += character;
        groupLengths[groupLengths.length - 1]!++;
      } else {
        fraction += character;
      }
    } else if (fraction === undefined && decimals.includes(character)) {
      fraction = '';
    } else if (groups.includes(character) || (character === ' ' && options.grouping === 'edited')) {
      const isBeforeDigit = isDigit(text[index + 1]);
      if (character === ' ') {
        // Otherwise the space is between the number and a label
        const nextCharacter = text.slice(index).trimStart()[0] ?? '';
        const isWithinNumber =
          index !== start &&
          !decimals.includes(text[index - 1]!) &&
          (isDigit(nextCharacter) || decimals.includes(nextCharacter));
        if (!isWithinNumber) {
          break;
        }
        hasMisplacedGroup ||= !groups.includes(character);
      }
      usedGroups.add(character);
      if (fraction === undefined && integer !== '' && isBeforeDigit) {
        groupLengths.push(0);
      } else {
        hasMisplacedGroup = true;
      }
    } else {
      break;
    }
  }
  if (index === start) {
    return [];
  }

  const isGrouped = usedGroups.size > 0;
  const isExact =
    !hasMisplacedGroup &&
    (!isGrouped || (usedGroups.size === 1 && hasExactGroups(integer, groupLengths)));
  switch (options.grouping) {
    case 'edited': {
      break;
    }
    case 'exact': {
      if (!isExact) {
        return [];
      }
      break;
    }
    case 'required':
    case 'inferred': {
      const isGroup = isGrouped && (fraction !== undefined || groupLengths.length > 2);
      const isDecimal =
        options.grouping === 'inferred' &&
        !isGrouped &&
        fraction !== undefined &&
        (fraction.length !== 3 || integer === '' || integer === '0');
      if (!isExact || (!isGroup && !usedGroups.has(' ') && !isDecimal)) {
        return [];
      }
      break;
    }
    default: {
      options.grouping satisfies never;
    }
  }

  if (integer === '' && !fraction) {
    return [{ end: index, text: '', isComplete: false }];
  }
  const numberText = `${integer || '0'}.${fraction || '0'}`;
  const numbers: NumberToken[] = [{ end: index, text: numberText, isComplete: isExact }];
  for (const separator of options.exponentSeparators) {
    if (foldCase(text.slice(index, index + separator.length)) === separator) {
      const exponentStart = index + separator.length;
      const exponent = /^[+-]?\d*/.exec(text.slice(exponentStart))![0];
      const hasExponent = /\d/.test(exponent);
      numbers.push({
        end: exponentStart + exponent.length,
        text: hasExponent ? `${numberText}e${exponent}` : numberText,
        isComplete: isExact && hasExponent,
      });
    }
  }
  return numbers;
}

/**
 * Finds where the text stops matching a label that is missing some of its
 * characters. They can be at the end while the user types it, or anywhere when
 * they delete part of it.
 */
function getFragmentEnds(foldedText: string, start: number, foldedLabel: string) {
  const ends = new Set<number>();
  for (let prefixLength = 0; prefixLength < foldedLabel.length; prefixLength++) {
    if (
      prefixLength > 0 &&
      foldedText[start + prefixLength - 1] !== foldedLabel[prefixLength - 1]
    ) {
      break;
    }
    const prefixEnd = start + prefixLength;
    for (let suffixStart = prefixLength + 1; suffixStart <= foldedLabel.length; suffixStart++) {
      const suffix = foldedLabel.slice(suffixStart);
      if (foldedText.startsWith(suffix, prefixEnd)) {
        ends.add(prefixEnd + suffix.length);
      }
    }
  }
  // Punctuation alone could be a sign or separator instead
  return Array.from(ends).filter((end) => /[^\s.,+-]/.test(foldedText.slice(start, end)));
}

/**
 * Finds the parts other than the number that can start at an index.
 */
function readAffixes(
  text: string,
  foldedText: string,
  start: number,
  previousTokens: Token[],
  isAfterNumber: boolean,
  grammar: Grammar,
  options: ReadOptions,
): Token[] {
  const { labels, placements, hasParentheses } = grammar;
  const { allowsFragments, allowsNegative = true, allowsSpaces = true } = options;
  const character = text[start];
  if (character === ' ') {
    let end = start + 1;
    while (text[end] === ' ') {
      end++;
    }
    return allowsSpaces ? [{ kind: 'space', start, end, isAfterNumber }] : [];
  }

  const tokens: Token[] = [];
  function count(...kinds: Array<Token['kind']>) {
    return previousTokens.filter((token) => kinds.includes(token.kind)).length;
  }
  function addSymbol(kind: Token['kind']) {
    tokens.push({ kind, start, end: start + 1, isAfterNumber });
  }

  const hasSign = count('minus', 'plus', 'open') > 0;
  if (character === '-' && allowsNegative && !hasSign) {
    addSymbol('minus');
  } else if (character === '+' && !hasSign) {
    addSymbol('plus');
  } else if (character === '(' && hasParentheses && allowsNegative && !hasSign && !isAfterNumber) {
    addSymbol('open');
  } else if (character === ')' && hasParentheses && count('close') === 0 && isAfterNumber) {
    addSymbol('close');
  } else if (options.hasPercentSign && count('percent', 'permille') === 0) {
    if (character === '%') {
      addSymbol('percent');
    } else if (character === '‰') {
      addSymbol('permille');
    }
  }

  const hasFragment = previousTokens.some((token) => token.isFragment);
  for (const { kind, text: labelText, foldedText: foldedLabel, exponent, ...label } of labels) {
    const { maxCount, isBeforeNumber } = placements[kind];
    // A compact label can be the same as the currency, e.g. `K1.2K` in Zambia
    if (count(kind) >= maxCount || (kind === 'compact' && !isAfterNumber && !isBeforeNumber)) {
      continue;
    }
    const isSameCase = text.startsWith(labelText, start);
    if (isSameCase || (!label.isCaseSensitive && foldedText.startsWith(foldedLabel, start))) {
      const end = start + labelText.length;
      tokens.push({ kind, start, end, isAfterNumber, exponent, isOtherCase: !isSameCase });
    }
    if (allowsFragments && !hasFragment) {
      for (const end of getFragmentEnds(foldedText, start, foldedLabel)) {
        tokens.push({ kind, start, end, isAfterNumber, exponent: null, isFragment: true });
      }
    }
  }
  if (allowsFragments && !hasFragment && isAfterNumber) {
    for (const separator of options.exponentSeparators) {
      for (const end of getFragmentEnds(foldedText, start, separator)) {
        tokens.push({ kind: 'literal', start, end, isAfterNumber, isFragment: true });
      }
    }
  }
  return tokens;
}

function createReading(tokens: Token[], number: NumberToken | null, grammar: Grammar): Reading {
  function has(kind: Token['kind']) {
    return tokens.some((token) => token.kind === kind);
  }

  if (!number || number.text === '') {
    return { tokens, value: null, isComplete: false };
  }

  const isNegative = has('minus') || has('open');
  let value: number | null = Number((isNegative ? '-' : '') + number.text);
  for (const { kind, exponent } of tokens) {
    if (kind === 'compact') {
      // The magnitude isn't known if there is only part of a label
      value = value === null || exponent == null ? null : shiftDecimal(value, exponent);
    }
  }
  if (value !== null) {
    if (has('permille')) {
      value = shiftDecimal(value, -3);
    } else if (!grammar.isPercentUnit && (has('percent') || grammar.isPercentStyle)) {
      value = shiftDecimal(value, -2);
    }
  }
  if (value !== null && !Number.isFinite(value)) {
    value = null;
  }

  const isComplete =
    value !== null &&
    number.isComplete &&
    has('open') === has('close') &&
    !tokens.some((token) => token.isFragment);
  return { tokens, value, isComplete };
}

/**
 * Finds every way to read the text without leaving out any of its characters.
 */
function readText(text: string, grammar: Grammar, options: ReadOptions): Reading[] {
  const foldedText = foldCase(text);
  const readings: Reading[] = [];

  function readFrom(index: number, tokens: Token[], number: NumberToken | null) {
    if (index === text.length) {
      readings.push(createReading(tokens, number, grammar));
      return;
    }
    const isAfterNumber = number !== null;
    for (const token of readAffixes(
      text,
      foldedText,
      index,
      tokens,
      isAfterNumber,
      grammar,
      options,
    )) {
      readFrom(token.end, [...tokens, token], number);
    }
    if (!isAfterNumber) {
      for (const nextNumber of readNumber(text, index, options)) {
        readFrom(nextNumber.end, tokens, nextNumber);
      }
    }
  }

  readFrom(0, [], null);
  return readings;
}

/**
 * Picks the reading that is the most like what the format displays. The value is
 * `null` if there are several that are equally likely.
 */
function pickReading(readings: Reading[], grammar: Grammar): Reading | null {
  const { isBeforeNumber, isAfterNumber } = grammar.placements.unit;

  function getScore({ tokens }: Reading) {
    let score = 0;
    for (const token of tokens) {
      if (token.kind !== 'space') {
        // Fewer tokens means longer labels, e.g. `mM` for billions in Portuguese
        // instead of `m` for meters and `M` for millions.
        score -= 10;
      }
      if (token.isOtherCase) {
        // `Mm` is millions of meters in Portuguese even though `mM` is billions
        score -= 100;
      }
      if (token.kind === 'unit') {
        const isDisplayed = token.isAfterNumber ? isAfterNumber : isBeforeNumber;
        score += isDisplayed ? 1 : -1;
      }
    }
    return score;
  }

  const bestScore = Math.max(...readings.map(getScore));
  const [bestReading, ...otherReadings] = readings.filter(
    (reading) => getScore(reading) === bestScore,
  );
  if (!bestReading) {
    return null;
  }
  const isAmbiguous = otherReadings.some(({ value }) => value !== bestReading.value);
  return isAmbiguous ? { ...bestReading, value: null, isComplete: false } : bestReading;
}

function pickCompleteReading(readings: Reading[], grammar: Grammar) {
  const reading = pickReading(
    readings.filter(({ isComplete }) => isComplete),
    grammar,
  );
  return reading?.isComplete ? reading : null;
}

function readWord(text: string, grammar: Grammar): Reading | null {
  const isNegative = text.startsWith('-');
  const value = grammar.words.get(isNegative ? text.slice(1) : text);
  if (value === undefined) {
    return null;
  }
  return { tokens: [], value: isNegative ? -value : value, isComplete: true };
}

function getSeparators(text: string, grammar: Grammar) {
  return NATIVE_DIGIT_REGEX.test(text) ? grammar.nativeSeparators : grammar.latinSeparators;
}

/**
 * Reads text that has another locale's separators, such as `1 234,56` in English.
 */
function readForeignText(text: string, grammar: Grammar, options: Omit<ReadOptions, 'separators'>) {
  const readings = FOREIGN_SEPARATORS.flatMap((separators) =>
    readText(text, grammar, { ...options, separators }),
  );
  return pickCompleteReading(readings, grammar);
}

interface TypedTextOptions {
  allowsNegative?: boolean | undefined;
  allowsSpaces?: boolean | undefined;
}

/**
 * Reads text that is being entered, so it can be missing some of its parts.
 * Returns `null` if there is no way to complete it.
 */
function readTypedText(
  typedText: string,
  grammar: Grammar,
  { allowsNegative, allowsSpaces }: TypedTextOptions = {},
): Reading | null {
  const text = normalizeText(typedText);
  const { exponentSeparators, hasPercentSign } = grammar;
  const options: Omit<ReadOptions, 'separators'> = {
    grouping: 'edited',
    exponentSeparators,
    hasPercentSign,
    allowsNegative,
    allowsSpaces,
  };
  const separators = getSeparators(typedText, grammar);
  const readings = readText(text, grammar, { ...options, separators });
  const reading =
    readWord(text, grammar) ??
    pickCompleteReading(readings, grammar) ??
    readForeignText(text, grammar, { ...options, grouping: 'required' }) ??
    pickReading(readings, grammar) ??
    pickReading(
      readText(text, grammar, { ...options, separators, allowsFragments: true }),
      grammar,
    );
  if (reading) {
    return reading;
  }

  // Digits that are typed on the other side of a label belong to the number, e.g.
  // `5 kg7` or `3$5`. Compact labels are left out because the magnitude of the
  // number could be different.
  const symbols = grammar.labels.filter(({ kind }) => kind === 'unit').map((label) => label.text);
  for (const symbol of [...symbols, ...(hasPercentSign ? ['%'] : [])]) {
    const index = text.indexOf(symbol);
    const textBefore = text.slice(0, index).trimEnd();
    const textAfter = text.slice(index + symbol.length).trimStart();
    if (index !== -1 && /\d$/.test(textBefore) && /^\d/.test(textAfter)) {
      const joinedReadings = readText(textBefore + textAfter + symbol, grammar, {
        ...options,
        separators,
      });
      return pickReading(joinedReadings, grammar);
    }
  }
  return null;
}

/**
 * Reads text that is entered all at once, so it has to be a whole number. Unlike
 * typed text, it can have symbols that the format doesn't display.
 */
function readPastedText(pastedText: string, grammar: Grammar, isPartOfNumber = false) {
  const text = normalizeText(pastedText.trim());
  const options: Omit<ReadOptions, 'separators'> = {
    grouping: isPartOfNumber ? 'edited' : 'exact',
    exponentSeparators: Array.from(new Set([...grammar.exponentSeparators, 'e'])),
    hasPercentSign: true,
  };
  const separators = getSeparators(pastedText, grammar);
  return (
    readWord(text, grammar) ??
    pickCompleteReading(readText(text, grammar, { ...options, separators }), grammar) ??
    readForeignText(text, grammar, {
      ...options,
      grouping: isPartOfNumber ? 'required' : 'inferred',
    })
  );
}

/* -------------------------------------------------------------------------------------------------
 * Parsing
 * -----------------------------------------------------------------------------------------------*/

/**
 * Parses text that was formatted or that is being entered. Returns `null` if it
 * isn't a number, or if it isn't clear which one it is.
 */
function parseNumber(text: string, locale: Locale, format: Format): number | null {
  return readTypedText(text, getGrammar(locale, format))?.value ?? null;
}

/**
 * Whether text is a number, or could become one once the user enters the rest.
 */
function isPartialNumber(
  text: string,
  locale: Locale,
  format: Format,
  { allowsNegative = true }: { allowsNegative?: boolean | undefined } = {},
) {
  const grammar = getGrammar(locale, format);
  return readTypedText(text, grammar, { allowsNegative, allowsSpaces: grammar.hasSpaces }) !== null;
}

interface PastedText {
  textBefore: string;
  pastedText: string;
  textAfter: string;
}

/**
 * Parses text that is pasted between other text. Also returns the other text,
 * without the parts that the pasted text replaces.
 */
function parsePastedNumber(paste: PastedText, locale: Locale, format: Format) {
  const grammar = getGrammar(locale, format);
  const hasOtherDigits = DIGIT_REGEX.test(paste.textBefore + paste.textAfter);
  const { textBefore, pastedText, textAfter } = hasOtherDigits
    ? paste
    : removeReplacedLabels(paste, grammar);
  const text = textBefore + pastedText + textAfter;
  // Pasting only digits is the same as typing them
  const isTyped = Array.from(pastedText).every((character) => DIGIT_REGEX.test(character));
  const reading = isTyped
    ? readTypedText(text, grammar)
    : readPastedText(text, grammar, hasOtherDigits);
  return reading?.value == null ? null : { value: reading.value, textBefore, textAfter };
}

/**
 * Removes the labels and sign around a number, if the text that is pasted over
 * its digits has its own. Otherwise pasting `$12` over the digits of `$5` would
 * repeat the currency.
 */
function removeReplacedLabels(paste: PastedText, grammar: Grammar): PastedText {
  const textBefore = paste.textBefore.trimStart();
  const pastedReading = readPastedText(paste.pastedText, grammar);
  const otherReading = readPastedText(`${textBefore}1${paste.textAfter}`, grammar);
  if (!pastedReading || !otherReading) {
    return paste;
  }

  const pastedKinds = new Set(pastedReading.tokens.map(({ kind }) => kind));
  function isReplaced({ kind }: Token) {
    switch (kind) {
      case 'compact': {
        // An amount with a unit or currency is complete, so `$3` doesn't become `$3K`
        return pastedKinds.has('compact') || pastedKinds.has('unit');
      }
      case 'percent':
      case 'permille': {
        return pastedKinds.has('percent') || pastedKinds.has('permille');
      }
      case 'minus':
      case 'plus':
      case 'open':
      case 'close': {
        return pastedKinds.has('minus') || pastedKinds.has('plus') || pastedKinds.has('open');
      }
      case 'unit':
      case 'literal': {
        return pastedKinds.has(kind);
      }
      case 'space': {
        return false;
      }
      default: {
        kind satisfies never;
        return false;
      }
    }
  }

  const replacedTokens = otherReading.tokens.filter(isReplaced);
  if (replacedTokens.length === 0) {
    return paste;
  }
  const numberEnd = normalizeText(textBefore).length + 1;
  return {
    ...paste,
    textBefore: removeTokens(textBefore, 0, replacedTokens),
    textAfter: removeTokens(paste.textAfter, numberEnd, replacedTokens),
  };
}

/**
 * Removes the characters that tokens were read from. Tokens refer to normalized
 * text, which can be shorter because it has no invisible characters.
 */
function removeTokens(text: string, offset: number, tokens: Token[]) {
  let index = offset;
  const otherText = Array.from(text)
    .filter((character) => {
      const start = index;
      index += normalizeCharacter(character).length;
      return !tokens.some((token) => start >= token.start && start < token.end);
    })
    .join('');
  // The space that is left keeps a pasted label apart from the next one
  return otherText.trim() === '' ? '' : otherText;
}

export {
  formatNumber,
  getFormatter,
  isPartialNumber,
  parseNumber,
  parsePastedNumber,
  shiftDecimal,
};
