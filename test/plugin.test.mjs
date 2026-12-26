import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { SMA } from 'trading-signals';
import {
  createIndicators,
  registerIndicatorEntries,
  getPluginIndicatorRenderers,
} from '@tradejs/core/indicators';
import plugin, {
  indicatorEntries,
  fastKey,
  slowKey,
  movingAverages,
} from '@tradejs/plugin-trading-signals';
import example, {
  strategyEntries,
} from '@tradejs/plugin-trading-signals/example';

const bars = (prices) =>
  prices.map((close, i) => ({
    timestamp: 1700000100000 + i * 900000,
    open: close,
    high: close,
    low: close,
    close,
    volume: 1,
    turnover: close,
  }));
const trend = bars(Array.from({ length: 36 }, (_, i) => i + 1));

test('public ESM and CommonJS entries keep the example opt-in', () => {
  const require = createRequire(import.meta.url);
  assert.deepEqual(plugin.indicatorEntries, indicatorEntries);
  assert.equal(plugin.strategyEntries, undefined);
  assert.equal(example.strategyEntries, strategyEntries);
  assert.equal(
    require('@tradejs/plugin-trading-signals').indicatorEntries.length,
    2,
  );
  assert.equal(
    require('@tradejs/plugin-trading-signals/example').strategyEntries[0]
      .manifest.name,
    'TradingSignalsCross',
  );
});

test('the real TradeJS registry produces the two aligned price overlays', () => {
  const scope = 'trading-signals-test';
  registerIndicatorEntries(indicatorEntries, 'test', scope);
  const controller = createIndicators(trend, [], {
    pluginRegistryScope: scope,
    includeMlPayload: false,
  });
  assert.deepEqual(controller.latestNumbers(fastKey, 2), [31, 32]);
  assert.deepEqual(controller.latestNumbers(slowKey, 2), [25, 26]);
  const history = controller.result();
  for (const [index, period] of [9, 21].entries()) {
    const entry = indicatorEntries[index];
    const { renderer } = getPluginIndicatorRenderers(scope)[index];
    assert.equal(renderer.paneId, 'candle_pane');
    assert.equal(renderer.figures[0].key, entry.historyKey);
    const line = history[entry.historyKey];
    assert.equal(line.length, trend.length - period + 1);
    assert.equal(line[0], (period + 1) / 2);
    for (let i = 0; i < line.length; i++) {
      assert.equal(
        line[i],
        movingAverages(trend, i + period)[entry.historyKey],
      );
    }
  }
});

test('warm-up, invalid data and isolation across symbols', () => {
  assert.deepEqual(movingAverages([]), { [fastKey]: null, [slowKey]: null });
  assert.deepEqual(movingAverages(trend, 9), { [fastKey]: 5, [slowKey]: null });
  assert.throws(() => movingAverages(trend, trend.length + 1), RangeError);
  const broken = bars([...Array(20).fill(1), NaN]);
  assert.equal(movingAverages(broken)[slowKey], null);
  for (const entry of indicatorEntries) {
    assert.equal(entry.compute({ data: broken }), null);
    assert.equal(entry.compute({ data: bars(Array(21).fill(7)) }), 7);
    assert.equal(entry.compute({ data: [] }), null);
  }
  assert.equal(movingAverages(trend, 21)[slowKey], 11);
});

test('price corrections, appends, and restart agree with streaming trading-signals', () => {
  const prices = trend.map((c) => c.close);
  for (const [key, period] of [
    [fastKey, 9],
    [slowKey, 21],
  ]) {
    const stream = new SMA(period);
    stream.updates(prices);
    stream.replace(43);
    const corrected = bars([...prices.slice(0, -1), 43]);
    assert.equal(movingAverages(corrected)[key], stream.getResult());
    stream.add(50);
    const next = bars([...corrected.map((c) => c.close), 50]);
    assert.equal(movingAverages(next.slice(-period))[key], stream.getResult());
    assert.equal(
      movingAverages(next, corrected.length)[key],
      movingAverages(corrected)[key],
    );
  }
});

const [definition] = strategyEntries;
function runner(data, position, overrides = {}) {
  const config = definition.parseConfig({
    ...definition.defaults,
    ...overrides,
  });
  const strategyApi = {
    skip: (code) => ({ kind: 'skip', code }),
    getCurrentPosition: async () => position,
    getDecisionPriceContext: async () => ({ currentPrice: data.at(-1).close }),
    getDirectionalTpSlPrices: ({
      price,
      direction,
      stopLossDelta,
      takeProfitDelta,
    }) => {
      const sign = direction === 'LONG' ? 1 : -1;
      return {
        stopLossPrice: price * (1 - (sign * stopLossDelta) / 100),
        takeProfitPrice: price * (1 + (sign * takeProfitDelta) / 100),
      };
    },
    entry: async (params) => ({ kind: 'entry', ...params }),
  };
  return definition.createCore({ config, strategyApi, data });
}
test('example uses closed SMA crosses and sizes both directions for costs', async () => {
  for (const [price, direction] of [
    [110, 'LONG'],
    [90, 'SHORT'],
  ]) {
    const data = bars([...Array(21).fill(100), price]);
    const decision = await runner(data)(data.at(-1));
    assert.equal(decision.direction, direction);
    assert.equal(decision.additionalIndicators.prevFast, 100);
    assert.deepEqual(decision.indicators, movingAverages(data));
    const { qty, stopLossPrice, takeProfits } = decision.orderPlan;
    assert.ok(qty > 0 && qty * Math.abs(price - stopLossPrice) < 10);
    const slip = direction === 'LONG' ? 0.0002 : -0.0002;
    const fill = price * (1 + slip);
    const reservedCosts =
      (fill + stopLossPrice) * Math.abs(slip) +
      (fill * (1 + slip) + stopLossPrice * (1 - slip)) * 0.001;
    assert.ok(
      Math.abs(qty * (Math.abs(fill - stopLossPrice) + reservedCosts) - 10) <
        1e-8,
    );
    assert.ok(
      Math.abs(Math.abs(price - takeProfits[0].price) / price - 0.02) < 1e-10,
    );
    assert.equal(
      (await runner(data, { qty: 1 })(data.at(-1))).code,
      'POSITION_OPEN',
    );
    assert.equal((await runner(data)(data.at(-2))).code, 'INCOMPLETE_WINDOW');
    data[8].timestamp += 1;
    assert.equal((await runner(data)(data.at(-1))).code, 'INCOMPLETE_WINDOW');
  }
});
test('rejects live mode, invalid sizing, missing warm-up and repeated signals', async () => {
  assert.throws(() => runner(trend, null, { ENV: 'LIVE' }), /backtest-only/);
  assert.throws(() => runner(trend, null, { MAX_LOSS_VALUE: 0 }), /positive/);
  assert.throws(
    () => runner(trend, null, { RISK_SLIPPAGE_BPS: -2 }),
    /risk costs/,
  );
  assert.throws(() => runner(trend, null, { RISK_FEE_RATE: -1 }), /risk costs/);
  assert.equal((await runner(trend.slice(0, 21))(trend[20])).code, 'WARMUP');
  assert.equal((await runner(trend)(trend.at(-1))).code, 'NO_CROSS');
});
