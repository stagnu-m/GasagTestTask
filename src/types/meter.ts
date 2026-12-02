export type EnergyType = 'gas' | 'strom';

export type ReadingSource = 'customer' | 'estimated' | 'technician';

export interface Meter {
  id: number;
  meterNumber: string;
  energyType: EnergyType;
  unit: string;
  address: string;
  label: string;
}

export interface Reading {
  id: number;
  meterId: number;
  value: number;
  readAt: string;
  source: ReadingSource;
}

export interface CreateReadingPayload {
  value: number;
  readAt?: string;
}

export interface ApiErrorPayload {
  error: string;
  field?: string;
  message: string;
}

export interface WidgetConfig {
  energyType?: EnergyType;
  showHistory: boolean;
  successMessage: string;
}
