# Trading Signals for TradeJS

[По-русски](README.ru.md) · [Marketplace and trade replay](https://tradejs.dev/marketplace/trading-signals#backtest-report)

Plot two simple moving averages on the price chart with [trading-signals](https://github.com/bennycode/trading-signals) 8.4.1. The chart and the optional backtest calculate the same SMA(9) and SMA(21) from close prices.

## Add the indicators

Use Node.js 24 and a TradeJS project with compatible @tradejs/core and @tradejs/types (3.1.30 or later in the 3.x line).

```sh
npm install --save-exact @tradejs/plugin-trading-signals
```

Add the package to the existing `indicators` list in `tradejs.config.ts`. Preserve your other modules and presets. In a project with an explicit connector list the configuration can look like this.

```ts
import { defineConfig } from '@tradejs/core/config';

export default defineConfig({
  connectors: ['@tradejs/connectors'],
  indicators: ['@tradejs/plugin-trading-signals'],
});
```

Restart TradeJS and enable **Trading Signals · SMA 9** and **Trading Signals · SMA 21** on the chart. Both are off by default. Each line starts once its full window is available.

In a strategy, import `movingAverages` from the package. `movingAverages(candles)` returns `tradingSignalsSma9` and `tradingSignalsSma21`. A missing or non-finite close in the window yields `null` for that line. Pass an exclusive end index as the second argument to calculate an earlier value.

## Run the optional backtest

Install the extra dependency and add the following entry to the same configuration.

```sh
npm install --save-exact @tradejs/strategy-kit@3.0.7
```

```ts
strategies: ['@tradejs/plugin-trading-signals/example'],
```

`TradingSignalsCross` requires 22 consecutive 15-minute bars. A cross above the slow average opens a long, a cross below opens a short. The example skips new entries while a position is open. It runs only in backtest mode.

Use a development project with Redis Stack, Timescale and cached Bybit BTCUSDT candles from 30 September through 5 December 2026 UTC, including 60 days of warm-up. The report uses TradeJS CLI and connectors 3.1.31-beta.365. Run these commands in the project directory. If the Redis key exists, replace `example` in both commands with an unused name.

````sh
docker compose -f docker-compose.dev.yml exec -T redis redis-cli JSON.SET \
  'users:root:backtests:configs:TradingSignalsCross:example' '

The test covers 29 November through 5 December UTC. Execution uses the next open, 0.1% taker fees, 2 bps slippage per fill and no funding. The stop is 1% and the target 2% from the reference price. Quantity uses a 10 USDT risk request, with room for an adverse entry fill and the engine's cost reserve. Gaps can increase realized losses. The example demonstrates integration and makes no performance guarantee.

## Develop locally

```sh
corepack enable
yarn install --immutable
yarn checks
yarn pack --out ./plugin.tgz
````

The root export registers only indicators. Tests exercise ESM, CommonJS, TradeJS registration, corrections, gaps, crossover direction and sizing.
\
'{"INTERVAL":["15"],"MAX_LOSS_VALUE":[10]}' NX

npm run backtest -- --user root --config TradingSignalsCross:example \
--connector bybit --tickers BTCUSDT --timeframe 15 \
--startTime 1795910400000 --endTime 1796515200000 --cacheOnly \
--tests 1 --parallel 1 --backtestPriceMode open --backtestEntryDelayBars 1 \
--executionCosts '{"fees":{"makerRate":0,"takerRate":0.001},"slippage":{"baseBps":2,"spreadMultiplier":0,"marketImpactBps":0,"delayRiskMultiplier":0},"funding":{"enabled":false}}'

````

The test covers 29 November through 5 December UTC. Execution uses the next open, 0.1% taker fees, 2 bps slippage per fill and no funding. The stop is 1% and the target 2% from the reference price. Quantity uses a 10 USDT risk request, with room for an adverse entry fill and the engine's cost reserve. Gaps can increase realized losses. The example demonstrates integration and makes no performance guarantee.

## Develop locally

```sh
corepack enable
yarn install --immutable
yarn checks
yarn pack --out ./plugin.tgz
````

The root export registers only indicators. Tests exercise ESM, CommonJS, TradeJS registration, corrections, gaps, crossover direction and sizing.
