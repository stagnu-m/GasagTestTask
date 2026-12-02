<template>
  <div class="zaehlerstand-widget">
    <p v-if="isLoadingMeters" class="zw-status" role="status" aria-live="polite">
      Zähler werden geladen …
    </p>

    <div v-else-if="metersError" class="zw-feedback zw-feedback--error" role="alert">
      <span>{{ metersError }}</span>
      <button type="button" class="zw-button zw-button--secondary" @click="loadMeters">
        Erneut versuchen
      </button>
    </div>

    <p v-else-if="meters.length === 0" class="zw-status" role="status">
      Keine Zähler gefunden.
    </p>

    <template v-else-if="currentMeter">
      <div class="zw-field">
        <label class="zw-label" :for="meterSelectId">Zähler auswählen</label>
        <select
          :id="meterSelectId"
          v-model="selectedMeterId"
          class="zw-select"
          :disabled="isSubmitting"
        >
          <option v-for="meter in meters" :key="meter.id" :value="meter.id">
            {{ meter.label }} – {{ formatMeterNumber(meter.meterNumber) }} ({{ meter.address }})
          </option>
        </select>
      </div>

      <p v-if="isLoadingReadings" class="zw-status" role="status" aria-live="polite">
        Ablesungen werden geladen …
      </p>

      <div v-else-if="readingsError" class="zw-feedback zw-feedback--error" role="alert">
        <span>{{ readingsError }}</span>
        <button type="button" class="zw-button zw-button--secondary" @click="reloadReadings">
          Erneut versuchen
        </button>
      </div>

      <p v-else-if="latestReading" class="zw-summary">
        Letzter Stand:
        <strong>{{ formatReadingValue(latestReading.value) }} {{ currentMeter.unit }}</strong>
        vom {{ formatReadDate(latestReading.readAt) }}
      </p>

      <p v-else class="zw-muted">
        Noch keine Ablesungen vorhanden.
      </p>

      <form class="zw-form" novalidate @submit.prevent="handleSubmit">
        <label class="zw-label" :for="readingInputId">
          Neuer Zählerstand ({{ currentMeter.unit }})
        </label>
        <div class="zw-form-row">
          <input
            :id="readingInputId"
            v-model="newValue"
            class="zw-input"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            placeholder="z. B. 11900,5"
            :disabled="isSubmitting"
            :aria-invalid="submitError ? 'true' : undefined"
            :aria-describedby="readingDescribedBy"
            @input="submitError = null"
          />
          <button
            type="submit"
            class="zw-button zw-button--primary"
            :disabled="isSubmitting || isLoadingReadings"
          >
            {{ isSubmitting ? 'Wird gesendet …' : 'Senden' }}
          </button>
        </div>
        <p :id="readingHintId" class="zw-hint">
          Eingabe mit Komma oder Punkt möglich (z. B. 11900,5).
        </p>

        <p
          v-if="submitError"
          :id="readingErrorId"
          class="zw-feedback zw-feedback--error"
          role="alert"
        >
          {{ submitError }}
        </p>

        <p
          v-if="submitSuccess"
          class="zw-feedback zw-feedback--success"
          role="status"
          aria-live="polite"
        >
          {{ submitSuccess }}
        </p>
      </form>

      <div
        v-if="showHistory && !isLoadingReadings && !readingsError && sortedReadings.length > 0"
        class="zw-table-wrap"
      >
        <table class="zw-table">
          <thead>
            <tr>
              <th scope="col">Datum</th>
              <th scope="col">Stand</th>
              <th scope="col">Quelle</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="reading in sortedReadings" :key="reading.id">
              <td>{{ formatReadDate(reading.readAt) }}</td>
              <td>{{ formatReadingValue(reading.value) }} {{ currentMeter.unit }}</td>
              <td>{{ formatReadingSource(reading.source) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script lang="ts">
let nextWidgetInstance = 0;
</script>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue';
import type { EnergyType, Meter, Reading } from '../types/meter';
import {
  createReading,
  fetchMeters,
  fetchReadings,
  getApiErrorMessage,
  isAbortError,
} from '../services/meterApi';
import {
  formatMeterNumber,
  formatReadDate,
  formatReadingSource,
  formatReadingValue,
} from '../utils/format';
import { sortReadingsDesc, validateReadingInput } from '../utils/readingValidation';
import { DEFAULT_SUCCESS_MESSAGE } from '../utils/widgetConfig';

interface Props {
  energyType?: EnergyType;
  showHistory?: boolean;
  successMessage?: string;
}

const props = withDefaults(defineProps<Props>(), {
  energyType: undefined,
  showHistory: true,
  successMessage: DEFAULT_SUCCESS_MESSAGE,
});

const widgetInstance = ++nextWidgetInstance;
const meterSelectId = `${useId()}-${widgetInstance}`;
const readingInputId = `${useId()}-${widgetInstance}`;
const readingHintId = `${useId()}-${widgetInstance}`;
const readingErrorId = `${useId()}-${widgetInstance}`;

const meters = ref<Meter[]>([]);
const selectedMeterId = ref<number | null>(null);
const readings = ref<Reading[]>([]);
const newValue = ref('');

const isLoadingMeters = ref(false);
const isLoadingReadings = ref(false);
const isSubmitting = ref(false);

const metersError = ref<string | null>(null);
const readingsError = ref<string | null>(null);
const submitError = ref<string | null>(null);
const submitSuccess = ref<string | null>(null);

let metersAbortController: AbortController | null = null;
let readingsAbortController: AbortController | null = null;
let submitAbortController: AbortController | null = null;

const currentMeter = computed<Meter | null>(
  () => meters.value.find((meter) => meter.id === selectedMeterId.value) ?? null,
);

const sortedReadings = computed<Reading[]>(() => sortReadingsDesc(readings.value));

const latestReading = computed<Reading | null>(() => sortedReadings.value[0] ?? null);

const effectiveSuccessMessage = computed<string>(
  () => props.successMessage?.trim() || DEFAULT_SUCCESS_MESSAGE,
);

const readingDescribedBy = computed<string>(() =>
  submitError.value ? `${readingHintId} ${readingErrorId}` : readingHintId,
);

async function loadMeters(): Promise<void> {
  metersAbortController?.abort();
  const controller = new AbortController();
  metersAbortController = controller;

  isLoadingMeters.value = true;
  metersError.value = null;

  try {
    const loadedMeters = await fetchMeters(props.energyType, controller.signal);
    if (metersAbortController !== controller) {
      return;
    }

    meters.value = loadedMeters;
    if (loadedMeters.length === 0) {
      selectedMeterId.value = null;
      readings.value = [];
      return;
    }

    const stillAvailable = loadedMeters.some((meter) => meter.id === selectedMeterId.value);
    if (!stillAvailable) {
      selectedMeterId.value = loadedMeters[0].id;
    }
  } catch (error) {
    if (isAbortError(error)) {
      return;
    }
    metersError.value = getApiErrorMessage(
      error,
      'Zähler konnten nicht geladen werden. Bitte versuche es erneut.',
    );
  } finally {
    if (metersAbortController === controller) {
      isLoadingMeters.value = false;
    }
  }
}

async function loadReadings(meterId: number): Promise<void> {
  readingsAbortController?.abort();
  const controller = new AbortController();
  readingsAbortController = controller;

  isLoadingReadings.value = true;
  readingsError.value = null;

  try {
    const loadedReadings = await fetchReadings(meterId, controller.signal);
    if (readingsAbortController !== controller) {
      return;
    }
    readings.value = loadedReadings;
  } catch (error) {
    if (isAbortError(error)) {
      return;
    }
    readingsError.value = getApiErrorMessage(
      error,
      'Ablesungen konnten nicht geladen werden. Bitte versuche es erneut.',
    );
  } finally {
    if (readingsAbortController === controller) {
      isLoadingReadings.value = false;
    }
  }
}

function reloadReadings(): void {
  if (selectedMeterId.value !== null) {
    void loadReadings(selectedMeterId.value);
  }
}

watch(selectedMeterId, (nextMeterId) => {
  submitAbortController?.abort();
  submitAbortController = null;
  isSubmitting.value = false;

  newValue.value = '';
  submitError.value = null;
  submitSuccess.value = null;
  readingsError.value = null;
  readings.value = [];

  if (nextMeterId !== null) {
    void loadReadings(nextMeterId);
  } else {
    readingsAbortController?.abort();
    isLoadingReadings.value = false;
  }
});

async function handleSubmit(): Promise<void> {
  if (!currentMeter.value || isSubmitting.value || isLoadingReadings.value) {
    return;
  }

  submitError.value = null;
  submitSuccess.value = null;

  const validation = validateReadingInput(newValue.value, latestReading.value?.value ?? null);
  if (!validation.valid) {
    submitError.value = validation.error;
    return;
  }

  const targetMeterId = currentMeter.value.id;
  submitAbortController?.abort();
  const controller = new AbortController();
  submitAbortController = controller;
  isSubmitting.value = true;

  try {
    const created = await createReading(
      targetMeterId,
      { value: validation.value },
      controller.signal,
    );

    if (submitAbortController !== controller || selectedMeterId.value !== targetMeterId) {
      return;
    }

    readings.value = sortReadingsDesc([created, ...readings.value]);
    newValue.value = '';
    submitSuccess.value = effectiveSuccessMessage.value;
  } catch (error) {
    if (isAbortError(error)) {
      return;
    }
    submitError.value = getApiErrorMessage(
      error,
      'Der Zählerstand konnte nicht übermittelt werden. Bitte versuche es erneut.',
    );
  } finally {
    if (submitAbortController === controller) {
      isSubmitting.value = false;
    }
  }
}

onMounted(() => {
  void loadMeters();
});

onUnmounted(() => {
  metersAbortController?.abort();
  readingsAbortController?.abort();
  submitAbortController?.abort();
});
</script>

<style scoped>
.zaehlerstand-widget {
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #1a1a1a;
  max-width: 640px;
}

.zw-field {
  margin-bottom: 16px;
}

.zw-label {
  display: block;
  font-size: 0.9rem;
  font-weight: 600;
  margin-bottom: 6px;
  color: #102a43;
}

.zw-select,
.zw-input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  font-size: 1rem;
  border: 1px solid #9fb3c8;
  border-radius: 6px;
  background-color: #ffffff;
  color: #1a1a1a;
}

.zw-select:focus,
.zw-input:focus {
  outline: 2px solid #004b87;
  outline-offset: 1px;
  border-color: #004b87;
}

.zw-select:disabled,
.zw-input:disabled {
  background-color: #f0f4f8;
  cursor: not-allowed;
}

.zw-summary {
  margin: 0 0 16px;
  padding: 10px 12px;
  background-color: #ffffff;
  border-left: 4px solid #004b87;
  border-radius: 4px;
}

.zw-status,
.zw-muted {
  margin: 0 0 16px;
  color: #486581;
}

.zw-form {
  margin-bottom: 16px;
}

.zw-form-row {
  display: flex;
  gap: 8px;
  align-items: stretch;
}

.zw-form-row .zw-input {
  flex: 1 1 auto;
}

.zw-hint {
  margin: 6px 0 0;
  font-size: 0.825rem;
  color: #486581;
}

.zw-button {
  padding: 10px 18px;
  font-size: 0.95rem;
  font-weight: 600;
  border-radius: 6px;
  border: 1px solid transparent;
  cursor: pointer;
  white-space: nowrap;
}

.zw-button--primary {
  background-color: #004b87;
  color: #ffffff;
}

.zw-button--primary:hover:not(:disabled) {
  background-color: #003a6b;
}

.zw-button--primary:disabled {
  background-color: #829ab1;
  cursor: not-allowed;
}

.zw-button--secondary {
  background-color: #ffffff;
  color: #004b87;
  border-color: #004b87;
}

.zw-button--secondary:hover {
  background-color: #f0f4f8;
}

.zw-feedback {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 0.925rem;
}

.zw-feedback--error {
  background-color: #fde8e8;
  border: 1px solid #e02424;
  color: #9b1c1c;
}

.zw-feedback--success {
  background-color: #def7ec;
  border: 1px solid #0e9f6e;
  color: #03543f;
}

.zw-table-wrap {
  overflow-x: auto;
  margin-top: 16px;
}

.zw-table {
  width: 100%;
  border-collapse: collapse;
  background-color: #ffffff;
  border-radius: 6px;
  overflow: hidden;
}

.zw-table th,
.zw-table td {
  padding: 10px 12px;
  text-align: left;
  border-bottom: 1px solid #d9e2ec;
}

.zw-table thead th {
  background-color: #f0f4f8;
  color: #102a43;
  font-size: 0.875rem;
  font-weight: 600;
}

.zw-table tbody tr:last-child td {
  border-bottom: none;
}

@media (max-width: 480px) {
  .zw-form-row {
    flex-direction: column;
  }
}
</style>
