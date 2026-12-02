import { describe, expect, it } from 'vitest';
import type { Reading } from '../../types/meter';
import {
  MAX_METER_READING,
  sortReadingsDesc,
  validateReadingInput,
} from '../readingValidation';

describe('validateReadingInput', () => {
  it('akzeptiert Ganzzahlen und Zahlen mit Komma oder Punkt', () => {
    expect(validateReadingInput('11900')).toEqual({ valid: true, value: 11900 });
    expect(validateReadingInput('11900,5')).toEqual({ valid: true, value: 11900.5 });
    expect(validateReadingInput('11900.5')).toEqual({ valid: true, value: 11900.5 });
    expect(validateReadingInput('  11900,25  ')).toEqual({ valid: true, value: 11900.25 });
    expect(validateReadingInput('0')).toEqual({ valid: true, value: 0 });
  });

  it('akzeptiert einen Wert gleich dem letzten Zählerstand', () => {
    expect(validateReadingInput('11820,1', 11820.1)).toEqual({ valid: true, value: 11820.1 });
  });

  it('akzeptiert einen Wert größer als der letzte Zählerstand bis zum Maximum', () => {
    expect(validateReadingInput('11900,5', 11820.1)).toEqual({ valid: true, value: 11900.5 });
    expect(validateReadingInput(String(MAX_METER_READING), 11820.1)).toEqual({
      valid: true,
      value: MAX_METER_READING,
    });
  });

  it('lehnt leere Eingaben ab', () => {
    expect(validateReadingInput('')).toEqual({
      valid: false,
      error: 'Bitte einen Zählerstand eingeben.',
    });
    expect(validateReadingInput('   ')).toEqual({
      valid: false,
      error: 'Bitte einen Zählerstand eingeben.',
    });
  });

  it('lehnt negative Zahlen mit klarer Meldung ab', () => {
    expect(validateReadingInput('-5')).toEqual({
      valid: false,
      error: 'Der Zählerstand darf nicht negativ sein.',
    });
    expect(validateReadingInput(' -0,5 ')).toEqual({
      valid: false,
      error: 'Der Zählerstand darf nicht negativ sein.',
    });
  });

  it('lehnt ungültige Formate, mehrere Trennzeichen und Sonderwerte ab', () => {
    for (const invalid of ['abc', '12.34,56', '1,2,3', '1e5', ',5', '12.', 'NaN', 'Infinity']) {
      const result = validateReadingInput(invalid);
      expect(result.valid).toBe(false);
    }
  });

  it('lehnt Werte oberhalb von MAX_METER_READING ab', () => {
    expect(validateReadingInput('10000000')).toEqual({
      valid: false,
      error: 'Der Zählerstand darf maximal 9.999.999 betragen.',
    });
    expect(validateReadingInput('9999999,1')).toEqual({
      valid: false,
      error: 'Der Zählerstand darf maximal 9.999.999 betragen.',
    });
  });

  it('lehnt Werte kleiner als der letzte Zählerstand ab', () => {
    expect(validateReadingInput('11820', 11820.1)).toEqual({
      valid: false,
      error: 'Der neue Zählerstand darf nicht kleiner als der letzte Stand sein.',
    });
  });
});

describe('sortReadingsDesc', () => {
  it('sortiert absteigend nach readAt und bei Gleichstand absteigend nach id', () => {
    const unsorted: Reading[] = [
      { id: 1, meterId: 1, value: 100, readAt: '2026-01-01', source: 'customer' },
      { id: 3, meterId: 1, value: 200, readAt: '2026-06-30', source: 'customer' },
      { id: 2, meterId: 1, value: 150, readAt: '2026-06-30', source: 'estimated' },
    ];

    const sorted = sortReadingsDesc(unsorted);

    expect(sorted.map((r) => r.id)).toEqual([3, 2, 1]);
    expect(unsorted.map((r) => r.id)).toEqual([1, 3, 2]);
  });
});
