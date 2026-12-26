import { defineIndicatorPlugin } from '@tradejs/core/config';
import type { Candle, IndicatorPluginEntry } from '@tradejs/types';
import { SMA } from 'trading-signals';

export const fastKey = 'tradingSignalsSma9';
export const slowKey = 'tradingSignalsSma21';

// The same callback can serve different symbols and replay prefixes. Keep the
// complete state in the supplied window, including the current close.
function average(
  data: readonly Candle[],
  period: number,
  end = data.length,
): number | null {
  if (end < period) return null;
  const sma = new SMA(period);
  for (let i = end - period; i < end; i++) {
    const close = data[i]?.close;
    if (close == null || !Number.isFinite(close)) return null;
    sma.add(close);
  }
  const value = sma.getResult();
  return value != null && Number.isFinite(value) ? value : null;
}

// A closed prefix is sufficient for the previous value. The strategy reads
// this API directly, without depending on a chart registry in the worker.
export function movingAverages(data: readonly Candle[], end = data.length) {
  if (!Number.isSafeInteger(end) || end < 0 || end > data.length)
    throw new RangeError('Invalid candle count');
  return {
    [fastKey]: average(data, 9, end),
    [slowKey]: average(data, 21, end),
  };
}

function entry(
  key: string,
  period: number,
  color: string,
): IndicatorPluginEntry {
  return {
    indicator: {
      id: key,
      label: 'Trading Signals · SMA ' + period,
      periods: [period],
      enabled: false,
    },
    historyKey: key,
    compute: ({ data }) => average(data, period),
    renderer: {
      paneId: 'candle_pane',
      shortName: 'TS SMA ' + period,
      figures: [
        { key, title: 'SMA ' + period, type: 'line', color, lineWidth: 2 },
      ],
    },
  };
}

export const indicatorEntries = [
  entry(fastKey, 9, '#0EA5E9'),
  entry(slowKey, 21, '#F59E0B'),
];
export default defineIndicatorPlugin({ indicatorEntries });
