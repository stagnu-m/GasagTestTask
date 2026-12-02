import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import ZaehlerstandWidget from '../ZaehlerstandWidget.vue';
import { mountZaehlerstandWidgets } from '../../main';
import type { Meter, Reading } from '../../types/meter';

const gasMeters: Meter[] = [
  {
    id: 1,
    meterNumber: '1ESY1160123456',
    energyType: 'gas',
    unit: 'm³',
    address: 'Musterstraße 12, 10115 Berlin',
    label: 'Wohnung',
  },
  {
    id: 3,
    meterNumber: '1ESY1160987654',
    energyType: 'gas',
    unit: 'm³',
    address: 'Beispielweg 3, 12345 Berlin',
    label: 'Gartenhaus',
  },
];

const stromMeters: Meter[] = [
  {
    id: 2,
    meterNumber: '1APA0012345678',
    energyType: 'strom',
    unit: 'kWh',
    address: 'Musterstraße 12, 10115 Berlin',
    label: 'Wohnung',
  },
];

const meter1UnsortedReadings: Reading[] = [
  { id: 1, meterId: 1, value: 10234.5, readAt: '2025-12-31', source: 'customer' },
  { id: 2, meterId: 1, value: 11820.1, readAt: '2026-06-30', source: 'customer' },
  { id: 3, meterId: 1, value: 9120.0, readAt: '2025-06-30', source: 'estimated' },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ZaehlerstandWidget', () => {
  it('lädt Zähler und unsortierte Ablesungen, sortiert sie und zeigt Einheit sowie deutsche Formate an', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/meters?energyType=gas') {
        return jsonResponse(gasMeters);
      }
      if (url === '/api/meters/1/readings?_sort=readAt&_order=desc') {
        return jsonResponse(meter1UnsortedReadings);
      }
      return jsonResponse({ error: 'NOT_FOUND', message: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(ZaehlerstandWidget, {
      props: { energyType: 'gas', showHistory: true },
    });

    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/meters?energyType=gas',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/meters/1/readings?_sort=readAt&_order=desc',
      expect.objectContaining({ method: 'GET' }),
    );

    const summary = wrapper.find('.zw-summary');
    expect(summary.text()).toContain('11.820,1 m³');
    expect(summary.text()).toContain('30.06.2026');

    const rows = wrapper.findAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[0].text()).toContain('30.06.2026');
    expect(rows[0].text()).toContain('11.820,1 m³');
    expect(rows[0].text()).toContain('Kund*in');
    expect(rows[2].text()).toContain('Schätzung');
  });

  it('blendet die Historientabelle aus, wenn showHistory false ist, zeigt aber den letzten Stand', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/meters?energyType=strom') {
          return jsonResponse(stromMeters);
        }
        return jsonResponse([
          { id: 4, meterId: 2, value: 4512, readAt: '2026-01-15', source: 'technician' },
          { id: 5, meterId: 2, value: 5890, readAt: '2026-07-01', source: 'customer' },
        ]);
      }),
    );

    const wrapper = mount(ZaehlerstandWidget, {
      props: { energyType: 'strom', showHistory: false },
    });

    await flushPromises();

    expect(wrapper.find('.zw-summary').text()).toContain('5.890 kWh');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('lädt Ablesungen beim Zählerwechsel neu, bricht alte Anfragen ab und setzt Eingaben zurück', async () => {
    let meter3Calls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/meters') {
        return jsonResponse(gasMeters);
      }
      if (url.startsWith('/api/meters/1/readings')) {
        return jsonResponse(meter1UnsortedReadings);
      }
      if (url.startsWith('/api/meters/3/readings')) {
        meter3Calls += 1;
        if (meter3Calls === 1) {
          return jsonResponse(
            {
              error: 'SERVICE_UNAVAILABLE',
              message: 'Der Dienst ist vorübergehend nicht erreichbar.',
            },
            503,
          );
        }
        return jsonResponse([
          { id: 6, meterId: 3, value: 812.3, readAt: '2026-03-01', source: 'customer' },
        ]);
      }
      return jsonResponse([], 200);
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(ZaehlerstandWidget);
    await flushPromises();

    await wrapper.find('input').setValue('abc');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.find('[role="alert"]').text()).toContain('gültige Zahl');

    await wrapper.find('select').setValue(3);
    await flushPromises();

    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('');
    expect(wrapper.find('[role="alert"]').text()).toContain(
      'Der Dienst ist vorübergehend nicht erreichbar.',
    );

    await wrapper.find('.zw-feedback--error button').trigger('click');
    await flushPromises();

    expect(wrapper.find('.zw-summary').text()).toContain('812,3 m³');
  });

  it('übermittelt gültige Eingaben mit Dezimalkomma und zeigt Erfolgsmeldung', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/meters?energyType=gas') {
        return jsonResponse([gasMeters[0]]);
      }
      if (url.startsWith('/api/meters/1/readings') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { value: number };
        expect(body.value).toBe(11900.5);
        return jsonResponse(
          {
            id: 99,
            meterId: 1,
            value: 11900.5,
            readAt: '2026-07-15',
            source: 'customer',
          },
          201,
        );
      }
      return jsonResponse(meter1UnsortedReadings);
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(ZaehlerstandWidget, {
      props: {
        energyType: 'gas',
        successMessage: 'Danke für den Gasstand!',
      },
    });
    await flushPromises();

    await wrapper.find('input').setValue('11900,5');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('');
    expect(wrapper.find('.zw-feedback--success').text()).toBe('Danke für den Gasstand!');
    expect(wrapper.find('.zw-summary').text()).toContain('11.900,5 m³');
    expect(wrapper.findAll('tbody tr')[0].text()).toContain('11.900,5 m³');
  });

  it('verhindert unplausible Werte vor dem POST, erlaubt aber denselben Stand', async () => {
    const postSpy = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (init?.method === 'POST') {
          postSpy(init.body);
          return jsonResponse(
            { id: 77, meterId: 1, value: 11820.1, readAt: '2026-07-15', source: 'customer' },
            201,
          );
        }
        if (url === '/api/meters') {
          return jsonResponse([gasMeters[0]]);
        }
        return jsonResponse(meter1UnsortedReadings);
      }),
    );

    const wrapper = mount(ZaehlerstandWidget);
    await flushPromises();

    await wrapper.find('input').setValue('11820');
    await wrapper.find('form').trigger('submit');
    expect(postSpy).not.toHaveBeenCalled();
    expect(wrapper.find('[role="alert"]').text()).toContain('nicht kleiner');

    await wrapper.find('input').setValue('11820,1');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('zeigt Serverfehler bei fehlgeschlagenem POST an', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (init?.method === 'POST') {
          return jsonResponse(
            {
              error: 'VALIDATION_ERROR',
              field: 'value',
              message: 'Serverseitiger Validierungsfehler',
            },
            400,
          );
        }
        if (url === '/api/meters') {
          return jsonResponse([gasMeters[0]]);
        }
        return jsonResponse(meter1UnsortedReadings);
      }),
    );

    const wrapper = mount(ZaehlerstandWidget);
    await flushPromises();

    await wrapper.find('input').setValue('12000');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain('Serverseitiger Validierungsfehler');
  });

  it('behandelt leere Zählerlisten und erzeugt eindeutige IDs für mehrere Instanzen', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('energyType=strom')) {
          return jsonResponse([]);
        }
        if (url.includes('energyType=gas')) {
          return jsonResponse([gasMeters[0]]);
        }
        return jsonResponse(meter1UnsortedReadings);
      }),
    );

    const w1 = mount(ZaehlerstandWidget, { props: { energyType: 'gas' } });
    const w2 = mount(ZaehlerstandWidget, { props: { energyType: 'gas' } });
    const empty = mount(ZaehlerstandWidget, { props: { energyType: 'strom' } });

    await flushPromises();

    expect(empty.text()).toContain('Keine Zähler gefunden.');
    expect(w1.find('input').attributes('id')).not.toBe(w2.find('input').attributes('id'));
    expect(w1.find('select').attributes('id')).not.toBe(w2.find('select').attributes('id'));
  });

  it('bricht laufende Ablesungs-Anfragen beim schnellen Zählerwechsel ab und deaktiviert Senden während POST', async () => {
    let firstReadingsSignal: AbortSignal | null | undefined;
    let resolveFirstReadings!: (value: Response) => void;
    let resolvePost!: (value: Response) => void;

    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === '/api/meters') {
          return Promise.resolve(jsonResponse(gasMeters));
        }
        if (url.startsWith('/api/meters/1/readings')) {
          firstReadingsSignal = init?.signal;
          return new Promise<Response>((resolve) => {
            resolveFirstReadings = resolve;
          });
        }
        if (url.startsWith('/api/meters/3/readings') && init?.method === 'POST') {
          return new Promise<Response>((resolve) => {
            resolvePost = resolve;
          });
        }
        if (url.startsWith('/api/meters/3/readings')) {
          return Promise.resolve(
            jsonResponse([
              { id: 6, meterId: 3, value: 812.3, readAt: '2026-03-01', source: 'customer' },
            ]),
          );
        }
        return Promise.resolve(jsonResponse([], 200));
      }),
    );

    const wrapper = mount(ZaehlerstandWidget);
    await flushPromises();

    expect(firstReadingsSignal?.aborted).toBe(false);

    await wrapper.find('select').setValue(3);
    await flushPromises();

    expect(firstReadingsSignal?.aborted).toBe(true);
    resolveFirstReadings(jsonResponse(meter1UnsortedReadings));
    await flushPromises();

    await wrapper.find('input').setValue('900');
    await wrapper.find('form').trigger('submit');

    const submitButton = wrapper.find('button[type="submit"]');
    expect(submitButton.attributes('disabled')).toBeDefined();
    expect(submitButton.text()).toContain('Wird gesendet');

    resolvePost(
      jsonResponse(
        { id: 10, meterId: 3, value: 900, readAt: '2026-07-20', source: 'customer' },
        201,
      ),
    );
    await flushPromises();

    expect(submitButton.attributes('disabled')).toBeUndefined();
    expect(wrapper.find('.zw-summary').text()).toContain('900 m³');
  });

  it('mountet alle [data-zaehlerstand-widget]-Elemente unabhängig und verhindert Doppel-Mounting', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('energyType=gas')) {
          return jsonResponse([gasMeters[0]]);
        }
        if (url.includes('energyType=strom')) {
          return jsonResponse(stromMeters);
        }
        return jsonResponse([]);
      }),
    );

    const container = document.createElement('div');
    container.innerHTML = `
      <div data-zaehlerstand-widget data-energy-type="gas"></div>
      <div data-zaehlerstand-widget data-energy-type="strom" data-show-history="false"></div>
    `;
    document.body.appendChild(container);

    mountZaehlerstandWidgets(container);
    await flushPromises();

    const widgets = container.querySelectorAll<HTMLElement>('[data-zaehlerstand-widget]');
    expect(widgets[0].getAttribute('data-zaehlerstand-mounted')).toBe('true');
    expect(widgets[1].getAttribute('data-zaehlerstand-mounted')).toBe('true');
    expect(widgets[0].textContent).toContain('m³');
    expect(widgets[1].textContent).toContain('kWh');

    const input0 = widgets[0].querySelector('input');
    const input1 = widgets[1].querySelector('input');
    expect(input0?.id).toBeTruthy();
    expect(input1?.id).toBeTruthy();
    expect(input0?.id).not.toBe(input1?.id);

    const htmlSnapshot = container.innerHTML;
    mountZaehlerstandWidgets(container);
    await flushPromises();
    expect(container.innerHTML).toBe(htmlSnapshot);

    container.remove();
  });
});
