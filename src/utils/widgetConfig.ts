import type { EnergyType, WidgetConfig } from '../types/meter';

export const DEFAULT_SUCCESS_MESSAGE =
  'Vielen Dank! Dein Zählerstand wurde erfolgreich übermittelt.';

function parseEnergyType(rawValue?: string): EnergyType | undefined {
  const normalized = rawValue?.trim().toLowerCase();
  if (normalized === 'gas' || normalized === 'strom') {
    return normalized;
  }
  return undefined;
}

/**
 * Liest die Widget-Konfiguration aus den `data-*`-Attributen eines Mount-Elements.
 */
export function parseWidgetConfig(element: HTMLElement): WidgetConfig {
  const energyType = parseEnergyType(element.dataset.energyType);
  const showHistory = element.dataset.showHistory?.trim().toLowerCase() !== 'false';
  const rawSuccessMessage = element.dataset.successMessage?.trim();
  const successMessage = rawSuccessMessage || DEFAULT_SUCCESS_MESSAGE;

  return {
    energyType,
    showHistory,
    successMessage,
  };
}
