import { createApp } from 'vue';
import ZaehlerstandWidget from './components/ZaehlerstandWidget.vue';
import { parseWidgetConfig } from './utils/widgetConfig';

const WIDGET_SELECTOR = '[data-zaehlerstand-widget]';
const MOUNTED_ATTRIBUTE = 'data-zaehlerstand-mounted';

let mountSequence = 0;

export function mountZaehlerstandWidgets(root: ParentNode = document): void {
  const targets = root.querySelectorAll<HTMLElement>(WIDGET_SELECTOR);

  for (const element of targets) {
    if (element.hasAttribute(MOUNTED_ATTRIBUTE)) {
      continue;
    }

    const config = parseWidgetConfig(element);
    element.setAttribute(MOUNTED_ATTRIBUTE, 'true');

    const app = createApp(ZaehlerstandWidget, {
      energyType: config.energyType,
      showHistory: config.showHistory,
      successMessage: config.successMessage,
    });
    app.config.idPrefix = `zw-${++mountSequence}`;
    app.mount(element);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => mountZaehlerstandWidgets(), { once: true });
} else {
  mountZaehlerstandWidgets();
}
