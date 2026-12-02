import type { ReadingSource } from '../types/meter';

const READING_VALUE_FORMATTER = new Intl.NumberFormat('de-DE', {
  maximumFractionDigits: 6,
});

const READ_DATE_FORMATTER = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const ISO_DATE_PREFIX_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

const SOURCE_LABELS: Record<ReadingSource, string> = {
  customer: 'Kund*in',
  estimated: 'Schätzung',
  technician: 'Techniker*in',
};

/**
 * Formatiert eine Zählernummer für die Anzeige in 4er-Blöcken.
 * Beispiel: "1ESY1160123456" -> "1ESY 1160 1234 56"
 */
export function formatMeterNumber(meterNumber: string): string {
  return meterNumber.replace(/\s+/g, '').replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * Formatiert einen Zählerstand gemäß deutschem Zahlenformat (de-DE).
 */
export function formatReadingValue(value: number): string {
  if (!Number.isFinite(value)) {
    return '–';
  }
  return READING_VALUE_FORMATTER.format(value);
}

/**
 * Formatiert ein ISO-Datum (YYYY-MM-DD) als DD.MM.YYYY.
 */
export function formatReadDate(isoDate: string): string {
  const match = ISO_DATE_PREFIX_PATTERN.exec(isoDate.trim());
  if (match) {
    return `${match[3]}.${match[2]}.${match[1]}`;
  }

  const parsed = new Date(isoDate);
  if (!Number.isNaN(parsed.getTime())) {
    return READ_DATE_FORMATTER.format(parsed);
  }

  return isoDate;
}

/**
 * Übersetzt die Quelle einer Ablesung in eine verständliche deutsche Bezeichnung.
 */
export function formatReadingSource(source: ReadingSource | string): string {
  if (source in SOURCE_LABELS) {
    return SOURCE_LABELS[source as ReadingSource];
  }
  return source;
}
