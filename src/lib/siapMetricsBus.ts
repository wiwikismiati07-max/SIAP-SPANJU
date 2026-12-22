export type SiapCoreModuleId =
  | 'survey'
  | 'sitelat'
  | 'izinsiswa'
  | 'keagamaan'
  | 'uks'
  | 'disiplinsiswa';

export interface LiveModuleMetricSnapshot {
  id: SiapCoreModuleId;
  periode: string;
  percentage: number;
  hasData: boolean;
  numeratorLabel?: string;
  dateStart?: string;
  dateEnd?: string;
  updatedAt: string;
}

export const SIAP_METRICS_EVENT = 'siap-spanju-metrics-updated';
export const SIAP_METRICS_STORAGE_KEY = 'siap_spanju_live_module_metrics_v1';
export const SIAP_METRICS_CHANNEL = 'siap_spanju_metrics_channel';

export const readLiveModuleMetrics = (): Partial<Record<SiapCoreModuleId, LiveModuleMetricSnapshot>> => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SIAP_METRICS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const publishModuleMetric = (
  metric: Omit<LiveModuleMetricSnapshot, 'updatedAt'> & { updatedAt?: string }
): void => {
  if (typeof window === 'undefined') return;
  const payload: LiveModuleMetricSnapshot = {
    ...metric,
    percentage: Number.isFinite(metric.percentage)
      ? Math.max(0, Math.min(100, metric.percentage))
      : 0,
    updatedAt: metric.updatedAt || new Date().toISOString()
  };

  try {
    const current = readLiveModuleMetrics();
    const prev = current[payload.id];
    const unchanged =
      prev &&
      prev.periode === payload.periode &&
      Math.abs((prev.percentage ?? 0) - payload.percentage) < 0.005 &&
      prev.hasData === payload.hasData &&
      prev.dateStart === payload.dateStart &&
      prev.dateEnd === payload.dateEnd &&
      prev.numeratorLabel === payload.numeratorLabel;

    const next = { ...current, [payload.id]: payload };
    localStorage.setItem(SIAP_METRICS_STORAGE_KEY, JSON.stringify(next));

    if (!unchanged) {
      window.dispatchEvent(new CustomEvent(SIAP_METRICS_EVENT, { detail: payload }));
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const bc = new BroadcastChannel(SIAP_METRICS_CHANNEL);
          bc.postMessage(payload);
          bc.close();
        } catch {
          // ignore BroadcastChannel errors
        }
      }
    }
  } catch {
    // ignore storage/dispatch errors
  }
};

export const subscribeModuleMetrics = (
  callback: (metric?: LiveModuleMetricSnapshot) => void
): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  const handleCustomEvent = (e: Event) => {
    const detail = (e as CustomEvent<LiveModuleMetricSnapshot>).detail;
    callback(detail);
  };

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === SIAP_METRICS_STORAGE_KEY) {
      callback();
    }
  };

  window.addEventListener(SIAP_METRICS_EVENT, handleCustomEvent);
  window.addEventListener('storage', handleStorageEvent);

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(SIAP_METRICS_CHANNEL);
      bc.onmessage = (event) => {
        callback(event.data as LiveModuleMetricSnapshot | undefined);
      };
    } catch {
      bc = null;
    }
  }

  return () => {
    window.removeEventListener(SIAP_METRICS_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
    if (bc) {
      try {
        bc.close();
      } catch {
        // ignore close error
      }
    }
  };
};
