import { describe, expect, it } from 'vitest';
import {
  formatMeterNumber,
  formatReadDate,
  formatReadingSource,
  formatReadingValue,
} from '../format';

describe('formatMeterNumber', () => {
  it('gruppiert die Zählernummer in 4er-Blöcke', () => {
    expect(formatMeterNumber('1ESY1160123456')).toBe('1ESY 1160 1234 56');
  });

  it('entfernt vorhandene Leerzeichen vor dem Gruppieren', () => {
    expect(formatMeterNumber('1ESY 116 0123456')).toBe('1ESY 1160 1234 56');
  });
});

describe('formatReadingValue', () => {
  it('formatiert Zählerstände im deutschen Zahlenformat', () => {
    expect(formatReadingValue(10234.5)).toBe('10.234,5');
    expect(formatReadingValue(5890)).toBe('5.890');
    expect(formatReadingValue(0)).toBe('0');
  });

  it('gibt einen Platzhalter für nicht-finite Werte zurück', () => {
    expect(formatReadingValue(Number.NaN)).toBe('–');
  });
});

describe('formatReadDate', () => {
  it('formatiert ISO-Daten als DD.MM.YYYY', () => {
    expect(formatReadDate('2026-06-30')).toBe('30.06.2026');
    expect(formatReadDate('2025-12-31')).toBe('31.12.2025');
  });

  it('gibt unlesbare Eingaben unverändert zurück', () => {
    expect(formatReadDate('unbekannt')).toBe('unbekannt');
  });
});

describe('formatReadingSource', () => {
  it('übersetzt bekannte Quellen ins Deutsche', () => {
    expect(formatReadingSource('customer')).toBe('Kund*in');
    expect(formatReadingSource('estimated')).toBe('Schätzung');
    expect(formatReadingSource('technician')).toBe('Techniker*in');
  });

  it('gibt unbekannte Werte unverändert zurück', () => {
    expect(formatReadingSource('other')).toBe('other');
  });
});
