import { defineStrategyPlugin } from '@tradejs/core/config';
import {
  createStrategyConfigParser,
  type ValidatedStrategyRegistryEntry,
} from '@tradejs/strategy-kit/config';
import { buildTradeEconomics } from '@tradejs/strategy-kit/risk';
import type { CreateStrategyCore, StrategyConfig } from '@tradejs/types';
import { fastKey, slowKey, movingAverages } from './index';

interface ExampleConfig extends StrategyConfig {
  ENV: string;
  RISK_FEE_RATE: number;
  RISK_SLIPPAGE_BPS: number;
  MAX_LOSS_VALUE: number;
}
const name = 'TradingSignalsCross';
const defaults: ExampleConfig = {
  ENV: 'BACKTEST',
  INTERVAL: '15',
  MAX_LOSS_VALUE: 10,
  RISK_FEE_RATE: 0.001,
  RISK_SLIPPAGE_BPS: 2,
  BACKTEST_PRICE_MODE: 'open',
  BACKTEST_ENTRY_DELAY_BARS: 1,
  AI_ENABLED: false,
  ML_ENABLED: false,
};

const createCore: CreateStrategyCore<ExampleConfig> = ({
  config,
  strategyApi,
  data,
}) => {
  if (config.ENV !== 'BACKTEST')
    throw new Error(name + ' is a backtest-only example');
  if (!Number.isFinite(config.MAX_LOSS_VALUE) || config.MAX_LOSS_VALUE <= 0)
    throw new Error('MAX_LOSS_VALUE must be positive');
  if (
    !Number.isFinite(config.RISK_FEE_RATE) ||
    config.RISK_FEE_RATE < 0 ||
    !Number.isFinite(config.RISK_SLIPPAGE_BPS) ||
    config.RISK_SLIPPAGE_BPS < 0 ||
    config.RISK_SLIPPAGE_BPS >= 10_000
  )
    throw new Error('Invalid risk costs');
  return async (candle) => {
    if (data.length < 22) return strategyApi.skip('WARMUP');
    const step = Number(config.INTERVAL) * 60_000;
    for (let i = 0; i < 22; i++) {
      const bar = data[data.length - 1 - i];
      if (
        !bar ||
        bar.timestamp !== candle.timestamp - i * step ||
        !(bar.close > 0) ||
        !Number.isFinite(bar.close)
      )
        return strategyApi.skip('INCOMPLETE_WINDOW');
    }
    const { [fastKey]: prevFast, [slowKey]: prevSlow } = movingAverages(
      data,
      data.length - 1,
    );
    const { [fastKey]: fast, [slowKey]: slow } = movingAverages(data);
    if (prevFast == null || fast == null || prevSlow == null || slow == null)
      return strategyApi.skip('INVALID_AVERAGE');
    const direction =
      prevFast <= prevSlow && fast > slow
        ? 'LONG'
        : prevFast >= prevSlow && fast < slow
          ? 'SHORT'
          : null;
    if (!direction) return strategyApi.skip('NO_CROSS');
    const position = await strategyApi.getCurrentPosition();
    if (position && position.qty > 0) return strategyApi.skip('POSITION_OPEN');
    const { currentPrice } = await strategyApi.getDecisionPriceContext();
    if (!Number.isFinite(currentPrice) || currentPrice <= 0)
      return strategyApi.skip('INVALID_PRICE');
    const { stopLossPrice, takeProfitPrice } =
      strategyApi.getDirectionalTpSlPrices({
        price: currentPrice,
        direction,
        stopLossDelta: 1,
        takeProfitDelta: 2,
        unit: 'percent',
      });
    const { lossPerUnit } = buildTradeEconomics({
      // Submission checks start at the fill and reserve costs from there.
      // Estimate that adverse fill first, keeping the original stop fixed.
      entryPrice:
        currentPrice *
        (1 +
          ((direction === 'LONG' ? 1 : -1) * config.RISK_SLIPPAGE_BPS) /
            10_000),
      stopLossPrice,
      takeProfitPrice,
      feeRate: config.RISK_FEE_RATE,
      slippageBps: config.RISK_SLIPPAGE_BPS,
    });
    const qty = config.MAX_LOSS_VALUE / lossPerUnit;
    if (!Number.isFinite(qty) || qty <= 0)
      return strategyApi.skip('INVALID_QUANTITY');
    return strategyApi.entry({
      code:
        direction === 'LONG' ? 'SMA9_CROSS_ABOVE_21' : 'SMA9_CROSS_BELOW_21',
      direction,
      indicators: { [fastKey]: fast, [slowKey]: slow },
      additionalIndicators: {
        [fastKey]: fast,
        [slowKey]: slow,
        prevFast,
        prevSlow,
      },
      orderPlan: {
        qty,
        stopLossPrice,
        takeProfits: [{ rate: 1, price: takeProfitPrice }],
      },
    });
  };
};

const strategy: ValidatedStrategyRegistryEntry<ExampleConfig> = {
  defaults,
  manifest: { name },
  createCore,
  parseConfig: createStrategyConfigParser({ strategyName: name, defaults }),
};
export const strategyEntries = [strategy];
export default defineStrategyPlugin({ strategyEntries });
