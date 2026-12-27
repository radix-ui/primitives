import { describe, expect, it } from 'vitest';
import {
  formatNumber,
  getFormatter,
  isPartialNumber,
  parseNumber,
  parsePastedNumber,
} from './number-field-parser';

// The text that is expected here is mostly formatted by the tests instead of
// written out, because it can be different in other versions of Node.js.
const LOCALES = [
  'en-US',
  'en-IN',
  'en-ZA',
  'ar-EG',
  'ar-AE',
  'bg-BG',
  'bn-BD',
  'cs-CZ',
  'da-DK',
  'de-AT',
  'de-CH',
  'de-DE',
  'es-ES',
  'es-PA',
  'fa-IR',
  'fi-FI',
  'fr-CH',
  'fr-FR',
  'he-IL',
  'hi-IN',
  'it-IT',
  'ja-JP',
  'ko-KR',
  'lt-LT',
  'lv-LV',
  'nb-NO',
  'pl-PL',
  'pt-BR',
  'pt-PT',
  'ru-RU',
  'sl-SI',
  'sv-SE',
  'th-TH',
  'tr-TR',
  'uk-UA',
  'vi-VN',
  'zh-CN',
  'zh-TW',
];

const STANDARD_FORMATS: Intl.NumberFormatOptions[] = [
  { maximumFractionDigits: 3 },
  { style: 'percent', maximumFractionDigits: 3 },
  { style: 'currency', currency: 'USD' },
  { style: 'currency', currency: 'EUR', currencyDisplay: 'name' },
  { style: 'currency', currency: 'CHF', currencyDisplay: 'code' },
  { style: 'currency', currency: 'USD', currencySign: 'accounting' },
  { style: 'unit', unit: 'kilogram' },
  { style: 'unit', unit: 'celsius' },
  { style: 'unit', unit: 'kilometer-per-hour', unitDisplay: 'long' },
];

// These have enough digits to display the numbers below without rounding them
const ABBREVIATED_FORMATS: Intl.NumberFormatOptions[] = [
  { notation: 'compact', maximumSignificantDigits: 9 },
  { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 9 },
  { notation: 'compact', style: 'currency', currency: 'USD', maximumSignificantDigits: 9 },
  { notation: 'compact', style: 'unit', unit: 'meter', maximumSignificantDigits: 9 },
  { notation: 'scientific', maximumSignificantDigits: 9 },
  { notation: 'engineering', maximumSignificantDigits: 9 },
];

const NUMBERS = [0, 1, 2, -5, 12.5, 1234.5, -12345.25, 1200000, -1234567.5];

describe('text that a format displays', () => {
  it.each(LOCALES)('is parsed as the number it was formatted from in %s', (locale) => {
    for (const format of [...STANDARD_FORMATS, ...ABBREVIATED_FORMATS]) {
      for (const number of NUMBERS) {
        const text = formatNumber(number, locale, format);
        const details = `${text} (${JSON.stringify(format)})`;
        expect(parseNumber(text, locale, format), details).toBeCloseTo(number, 6);
        const pasted = parsePastedNumber(
          { textBefore: '', pastedText: text, textAfter: '' },
          locale,
          format,
        );
        expect(pasted?.value, `Pasted ${details}`).toBeCloseTo(number, 6);
      }
    }
  });

  it.each(LOCALES)('can be typed one character at a time in %s', (locale) => {
    for (const format of [...STANDARD_FORMATS, ...ABBREVIATED_FORMATS]) {
      for (const number of NUMBERS) {
        const text = formatNumber(number, locale, format);
        for (let length = 1; length <= text.length; length++) {
          const typedText = text.slice(0, length);
          const details = `${typedText} of ${text} (${JSON.stringify(format)})`;
          expect(isPartialNumber(typedText, locale, format), details).toBe(true);
        }
      }
    }
  });

  it.each(LOCALES)('keeps its number when part of a symbol is deleted in %s', (locale) => {
    for (const format of STANDARD_FORMATS) {
      const parts = getFormatter(locale, format).formatToParts(1234.5);
      let partStart = 0;
      for (const { type, value } of parts) {
        if (type === 'currency' || type === 'unit') {
          const text = parts.map((part) => part.value).join('');
          const number = parseNumber(text, locale, format);
          for (let index = partStart; index < partStart + value.length; index++) {
            const editedText = text.slice(0, index) + text.slice(index + 1);
            // It can also be invalid, but it should never be another number
            const editedNumber = parseNumber(editedText, locale, format) ?? number;
            expect(editedNumber, `${editedText} (${JSON.stringify(format)})`).toBe(number);
          }
        }
        partStart += value.length;
      }
    }
  });
});

describe('text that is being entered', () => {
  it('is not a number if any of its characters are left over', () => {
    for (const text of [
      '1-2',
      '1.2.3',
      '5 lbs',
      '12:30',
      '10/12/2024',
      '2026-12-27',
      '--5',
      '+-5',
      '5kg',
      '$5',
      '5%',
      '(5)',
      '1e5',
      'NaN',
      'Infinity',
      '',
      ' ',
      '-',
      '.',
    ]) {
      expect(parseNumber(text, 'en-US', undefined), text).toBe(null);
    }
  });

  it('can be completed later', () => {
    const dollars = { style: 'currency', currency: 'USD' } as const;
    const kilograms = { style: 'unit', unit: 'kilogram' } as const;
    for (const text of ['-', '.', '-.', '+', '5.', '1,', '1,2']) {
      expect(isPartialNumber(text, 'en-US', undefined), text).toBe(true);
    }
    for (const text of ['$', '-$', '$-', '$.', '$5.']) {
      expect(isPartialNumber(text, 'en-US', dollars), text).toBe(true);
    }
    for (const text of ['5 ', '5 k', '5 g']) {
      expect(isPartialNumber(text, 'en-US', kilograms), text).toBe(true);
      expect(parseNumber(text, 'en-US', kilograms), text).toBe(5);
    }
    for (const text of ['1.2.', '--', '5-5', 'a', '5 x']) {
      expect(isPartialNumber(text, 'en-US', undefined), text).toBe(false);
    }
  });

  it('can only have a negative sign if negative numbers are allowed', () => {
    const accounting = { style: 'currency', currency: 'USD', currencySign: 'accounting' } as const;
    expect(isPartialNumber('-', 'en-US', undefined, { allowsNegative: true })).toBe(true);
    expect(isPartialNumber('-', 'en-US', undefined, { allowsNegative: false })).toBe(false);
    expect(isPartialNumber('($5', 'en-US', accounting, { allowsNegative: true })).toBe(true);
    expect(isPartialNumber('($5', 'en-US', accounting, { allowsNegative: false })).toBe(false);
  });

  it('can have groups in the wrong place until it is formatted', () => {
    expect(parseNumber('1,2345', 'en-US', undefined)).toBe(12345);
    expect(parseNumber('12,34,567', 'en-US', undefined)).toBe(1234567);
    expect(parseNumber(',234', 'en-US', undefined)).toBe(234);
    expect(parseNumber('1,,234', 'en-US', undefined)).toBe(1234);
    expect(parseNumber('1.23.456', 'de-DE', undefined)).toBe(123456);
    // Deleting the middle group of `1 200 000` leaves two spaces
    expect(parseNumber('1  000', 'fr-FR', undefined)).toBe(1000);
  });

  it('can have digits on both sides of a symbol', () => {
    const dollars = { style: 'currency', currency: 'USD' } as const;
    const kilograms = { style: 'unit', unit: 'kilogram' } as const;
    expect(parseNumber('3$5', 'en-US', dollars)).toBe(35);
    expect(parseNumber('5 kg7', 'en-US', kilograms)).toBe(57);
    // This could be 7,000, 75 or 75,000
    expect(parseNumber('7K5', 'en-US', { notation: 'compact' })).toBe(null);
  });

  it('does not continue a number after a decimal and a space', () => {
    const dollars = { style: 'currency', currency: 'USD', currencyDisplay: 'code' } as const;
    expect(parseNumber('USD. 5', 'en-US', dollars)).not.toBe(0.5);
  });

  it('can have the digits of any numbering system', () => {
    expect(parseNumber('١٢٣', 'en-US', undefined)).toBe(123);
    expect(parseNumber('१२३', 'en-US', undefined)).toBe(123);
    expect(parseNumber('１２３．５', 'ja-JP', undefined)).toBe(123.5);
    expect(parseNumber('١٬٢٣٤٫٥', 'ar-EG', undefined)).toBe(1234.5);
    expect(parseNumber('1,234.5', 'ar-EG', undefined)).toBe(1234.5);
  });

  it('can have symbols in another case unless they mean something else', () => {
    const dollars = { style: 'currency', currency: 'USD', currencyDisplay: 'code' } as const;
    const meters = { notation: 'compact', style: 'unit', unit: 'meter' } as const;
    expect(parseNumber('usd 5', 'en-US', dollars)).toBe(5);
    expect(parseNumber('1.2k', 'en-US', { notation: 'compact' })).toBe(1200);
    expect(parseNumber('5 m', 'en-US', meters)).toBe(5);
    expect(parseNumber('5M m', 'en-US', meters)).toBe(5000000);
    // `mM` is the suffix for billions
    expect(parseNumber('1,2 Mm', 'pt-PT', meters)).toBe(1200000);
  });

  it('can have the exponents of other languages in lowercase', () => {
    const format = { notation: 'scientific', maximumFractionDigits: 3 } as const;
    // The letter is Cyrillic in Ukrainian
    const text = formatNumber(-0.0015, 'uk-UA', format);
    expect(parseNumber(text, 'uk-UA', format)).toBe(-0.0015);
    expect(parseNumber(text.toLowerCase(), 'uk-UA', format)).toBe(-0.0015);
    expect(parseNumber('-1,5e-3', 'uk-UA', format)).toBe(-0.0015);
    expect(parseNumber('-1.5e-3', 'en-US', format)).toBe(-0.0015);
  });

  it('can be a word for a number', () => {
    const format = { style: 'unit', unit: 'day', unitDisplay: 'long' } as const;
    // "two days"
    expect(parseNumber(formatNumber(2, 'ar-AE', format), 'ar-AE', format)).toBe(2);
  });
});

describe('text that is pasted', () => {
  function paste(
    pastedText: string,
    { locale = 'en-US', format }: { locale?: string; format?: Intl.NumberFormatOptions } = {},
  ) {
    const paste = { textBefore: '', pastedText, textAfter: '' };
    return parsePastedNumber(paste, locale, format)?.value ?? null;
  }

  it('is ignored unless all of it is a number', () => {
    for (const text of [
      '123apples',
      '5 lbs',
      '1.2.3',
      '1-2',
      '1,2,3',
      '12:30',
      '10/12/2024',
      '27.12.2026',
      '2026-12-27',
      '192.168.0.1',
      '+1 (555) 123-4567',
      "1'234",
      '1e',
      '5 USD',
      'The 3 bears',
    ]) {
      expect(paste(text), text).toBe(null);
    }
  });

  it('can have the separators of another locale if they are not ambiguous', () => {
    expect(paste('1.234,56')).toBe(1234.56);
    expect(paste('1 234,56')).toBe(1234.56);
    expect(paste('1.234.567')).toBe(1234567);
    // Groups have 3 digits, so the comma is a decimal
    expect(paste('1,5')).toBe(1.5);
    expect(paste('1,2345')).toBe(1.2345);
    expect(paste('1,234.56', { locale: 'de-DE' })).toBe(1234.56);
    expect(paste('1.5', { locale: 'de-DE' })).toBe(1.5);
    // These are read how the locale displays them
    expect(paste('1,234')).toBe(1234);
    expect(paste('1.234')).toBe(1.234);
    expect(paste('1.234', { locale: 'de-DE' })).toBe(1234);
    expect(paste('1,234', { locale: 'de-DE' })).toBe(1.234);
  });

  it('can have an exponent, a percent sign or a sign after the number', () => {
    expect(paste('1.23E+5')).toBe(123000);
    expect(paste('1.5e-3')).toBe(0.0015);
    expect(paste('12%')).toBe(0.12);
    expect(paste('12', { format: { style: 'percent' } })).toBe(0.12);
    expect(paste('12%', { format: { style: 'unit', unit: 'percent' } })).toBe(12);
    expect(paste('5-')).toBe(-5);
    expect(paste('\u22125')).toBe(-5);
  });

  it('replaces the symbols around the number if it has its own', () => {
    const dollars = { style: 'currency', currency: 'USD' } as const;
    const dollarName = { style: 'currency', currency: 'USD', currencyDisplay: 'name' } as const;
    const compactPounds = {
      notation: 'compact',
      style: 'currency',
      currency: 'GBP',
      currencyDisplay: 'name',
    } as const;

    expect(
      parsePastedNumber({ textBefore: '$', pastedText: '$12', textAfter: '' }, 'en-US', dollars),
    ).toEqual({ value: 12, textBefore: '', textAfter: '' });
    expect(
      parsePastedNumber({ textBefore: '-$', pastedText: '-$12', textAfter: '' }, 'en-US', dollars),
    ).toEqual({ value: -12, textBefore: '', textAfter: '' });
    expect(
      parsePastedNumber({ textBefore: '$', pastedText: '12', textAfter: '' }, 'en-US', dollars),
    ).toEqual({ value: 12, textBefore: '$', textAfter: '' });
    expect(
      parsePastedNumber({ textBefore: '$', pastedText: '$12', textAfter: '5' }, 'en-US', dollars),
    ).toBe(null);
    // The hyphen in the name of the currency isn't a sign
    expect(
      parsePastedNumber(
        { textBefore: '', pastedText: '-12', textAfter: ' US-Dollar' },
        'de-DE',
        dollarName,
      ),
    ).toEqual({ value: -12, textBefore: '', textAfter: ' US-Dollar' });
    // The `B` in the name of the currency isn't a suffix
    expect(
      parsePastedNumber(
        { textBefore: '', pastedText: '3B', textAfter: ' British pounds' },
        'en-US',
        compactPounds,
      ),
    ).toEqual({ value: 3e9, textBefore: '', textAfter: ' British pounds' });
    expect(
      parsePastedNumber({ textBefore: '', pastedText: '3M', textAfter: 'K' }, 'en-US', {
        notation: 'compact',
      }),
    ).toEqual({ value: 3e6, textBefore: '', textAfter: '' });
  });
});

it('parses long text quickly', () => {
  const format = { style: 'currency', currency: 'USD', currencyDisplay: 'name' } as const;
  const startTime = performance.now();
  for (const text of [
    '1'.repeat(20000),
    '1,'.repeat(20000),
    '1 '.repeat(20000),
    `5${' '.repeat(20000)}x`,
    '-'.repeat(20000),
    'US dollars '.repeat(2000),
    'The 3 bears paid $5.00 for 12 pounds. '.repeat(1000),
  ]) {
    parseNumber(text, 'en-US', format);
    parsePastedNumber(
      { textBefore: '', pastedText: text, textAfter: ' US dollars' },
      'en-US',
      format,
    );
  }
  expect(performance.now() - startTime).toBeLessThan(2000);
});
