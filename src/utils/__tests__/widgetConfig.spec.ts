import { describe, expect, it } from 'vitest';
import { DEFAULT_SUCCESS_MESSAGE, parseWidgetConfig } from '../widgetConfig';

function createElementWithAttrs(attrs: Record<string, string>): HTMLElement {
  const el = document.createElement('div');
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

describe('parseWidgetConfig', () => {
  it('verwendet Standardwerte wenn keine Attribute gesetzt sind', () => {
    const el = document.createElement('div');
    expect(parseWidgetConfig(el)).toEqual({
      energyType: undefined,
      showHistory: true,
      successMessage: DEFAULT_SUCCESS_MESSAGE,
    });
  });

  it('liest gültige energyType-Werte (gas und strom)', () => {
    expect(parseWidgetConfig(createElementWithAttrs({ 'data-energy-type': 'gas' })).energyType).toBe(
      'gas',
    );
    expect(
      parseWidgetConfig(createElementWithAttrs({ 'data-energy-type': ' STROM ' })).energyType,
    ).toBe('strom');
  });

  it('fällt bei unbekanntem energyType auf undefined zurück', () => {
    expect(
      parseWidgetConfig(createElementWithAttrs({ 'data-energy-type': 'wasser' })).energyType,
    ).toBeUndefined();
    expect(
      parseWidgetConfig(createElementWithAttrs({ 'data-energy-type': '' })).energyType,
    ).toBeUndefined();
  });

  it('wertet data-show-history korrekt aus', () => {
    expect(
      parseWidgetConfig(createElementWithAttrs({ 'data-show-history': 'false' })).showHistory,
    ).toBe(false);
    expect(
      parseWidgetConfig(createElementWithAttrs({ 'data-show-history': 'true' })).showHistory,
    ).toBe(true);
    expect(
      parseWidgetConfig(createElementWithAttrs({ 'data-show-history': 'invalid' })).showHistory,
    ).toBe(true);
  });

  it('verwendet benutzerdefinierte Erfolgsmeldung oder Fallback bei Leerstring', () => {
    expect(
      parseWidgetConfig(
        createElementWithAttrs({ 'data-success-message': '  Danke schön!  ' }),
      ).successMessage,
    ).toBe('Danke schön!');
    expect(
      parseWidgetConfig(createElementWithAttrs({ 'data-success-message': '   ' }))
        .successMessage,
    ).toBe(DEFAULT_SUCCESS_MESSAGE);
  });
});
