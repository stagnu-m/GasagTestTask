import type { Reading } from '../types/meter';

export const MAX_METER_READING = 9_999_999;

export type ReadingValidationResult =
  | { valid: true; value: number }
  | { valid: false; error: string };

const NUMERIC_PATTERN = /^\d+([.,]\d+)?$/;

/**
 * Validiert und parst eine Benutzereingabe für einen Zählerstand.
 * Unterstützt deutsches Dezimalkomma sowie Dezimalpunkt und prüft gegen
 * den Maximalwert sowie optional den letzten bekannten Zählerstand.
 */
export function validateReadingInput(
  rawInput: string,
  latestReadingValue?: number | null,
): ReadingValidationResult {
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return { valid: false, error: 'Bitte einen Zählerstand eingeben.' };
  }

  if (trimmed.startsWith('-')) {
    return { valid: false, error: 'Der Zählerstand darf nicht negativ sein.' };
  }

  if (!NUMERIC_PATTERN.test(trimmed)) {
    return {
      valid: false,
      error: 'Bitte eine gültige Zahl eingeben (z. B. 11900,5).',
    };
  }

  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return {
      valid: false,
      error: 'Bitte eine gültige Zahl eingeben (z. B. 11900,5).',
    };
  }

  if (parsed > MAX_METER_READING) {
    return {
      valid: false,
      error: 'Der Zählerstand darf maximal 9.999.999 betragen.',
    };
  }

  if (
    latestReadingValue !== null &&
    latestReadingValue !== undefined &&
    Number.isFinite(latestReadingValue) &&
    parsed < latestReadingValue
  ) {
    return {
      valid: false,
      error: 'Der neue Zählerstand darf nicht kleiner als der letzte Stand sein.',
    };
  }

  return { valid: true, value: parsed };
}

/**
 * Sortiert Ablesungen absteigend nach `readAt` und bei Gleichstand absteigend nach `id`.
 */
export function sortReadingsDesc(readings: readonly Reading[]): Reading[] {
  return [...readings].sort((a, b) => {
    if (a.readAt !== b.readAt) {
      return b.readAt.localeCompare(a.readAt);
    }
    return b.id - a.id;
  });
}
