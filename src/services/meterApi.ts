import type { CreateReadingPayload, EnergyType, Meter, Reading } from '../types/meter';
import { sortReadingsDesc } from '../utils/readingValidation';

const REQUEST_TIMEOUT_MS = 10_000;

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api';
const API_BASE_URL = (rawBaseUrl || '/api').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly field?: string;

  constructor(message: string, status: number, code?: string, field?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message) {
    return error.message;
  }
  if (error instanceof Error && error.message && !(error instanceof TypeError)) {
    return error.message;
  }
  return fallback;
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

interface RawErrorBody {
  error?: unknown;
  field?: unknown;
  message?: unknown;
}

async function parseApiError(response: Response): Promise<ApiError> {
  let payload: RawErrorBody | null = null;

  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === 'object') {
      payload = parsed as RawErrorBody;
    }
  } catch {
    payload = null;
  }

  const message =
    payload && typeof payload.message === 'string' && payload.message.trim()
      ? payload.message
      : `Anfrage fehlgeschlagen (HTTP ${response.status}).`;
  const code = payload && typeof payload.error === 'string' ? payload.error : undefined;
  const field = payload && typeof payload.field === 'string' ? payload.field : undefined;

  return new ApiError(message, response.status, code, field);
}

async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, timeoutMs = REQUEST_TIMEOUT_MS } = options;

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (signal) {
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw await parseApiError(response);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (timedOut) {
      throw new ApiError(
        'Die Anfrage hat zu lange gedauert. Bitte versuche es erneut.',
        408,
        'TIMEOUT',
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function fetchMeters(
  energyType?: EnergyType,
  signal?: AbortSignal,
): Promise<Meter[]> {
  const query = energyType ? `?energyType=${encodeURIComponent(energyType)}` : '';
  return requestJson<Meter[]>(`/meters${query}`, { signal });
}

export async function fetchReadings(
  meterId: number,
  signal?: AbortSignal,
): Promise<Reading[]> {
  const readings = await requestJson<Reading[]>(
    `/meters/${meterId}/readings?_sort=readAt&_order=desc`,
    { signal },
  );
  return sortReadingsDesc(readings);
}

export async function createReading(
  meterId: number,
  payload: CreateReadingPayload,
  signal?: AbortSignal,
): Promise<Reading> {
  return requestJson<Reading>(`/meters/${meterId}/readings`, {
    method: 'POST',
    body: payload,
    signal,
  });
}
