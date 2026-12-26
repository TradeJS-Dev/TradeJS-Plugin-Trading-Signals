# Trading Signals для TradeJS

[English](README.md) · [Marketplace и разбор сделок](https://tradejs.dev/marketplace/trading-signals#backtest-report)

Плагин выводит на график две простые скользящие средние. Для графика и примера бэктеста он рассчитывает SMA(9) и SMA(21) по ценам закрытия через [trading-signals](https://github.com/bennycode/trading-signals) 8.4.1.

## Подключить индикаторы

Понадобятся Node.js 24 и проект TradeJS с совместимыми версиями `@tradejs/core` и `@tradejs/types` от 3.1.30 в ветке 3.x.

```sh
npm install --save-exact @tradejs/plugin-trading-signals
```

В файле `tradejs.config.ts` добавьте пакет в список `indicators`. Сохраните остальные модули и наборы настроек. Пример для проекта с явным списком коннекторов выглядит так.

```ts
import { defineConfig } from '@tradejs/core/config';

export default defineConfig({
  connectors: ['@tradejs/connectors'],
  indicators: ['@tradejs/plugin-trading-signals'],
});
```

Перезапустите TradeJS и включите на графике **Trading Signals · SMA 9** и **Trading Signals · SMA 21**. По умолчанию обе линии выключены. Каждая появится, когда накопится нужное число свечей.

Для расчёта в стратегии импортируйте из пакета функцию `movingAverages`. Вызов `movingAverages(candles)` возвращает `tradingSignalsSma9` и `tradingSignalsSma21`. Если в окне не хватает цен закрытия или встречается некорректное число, соответствующее значение будет `null`. Второй аргумент задаёт индекс первой свечи, которую нужно исключить вместе со следующими.

## Запустить пример бэктеста

Установите дополнительный пакет и добавьте стратегию в ту же конфигурацию.

```sh
npm install --save-exact @tradejs/strategy-kit@3.0.7
```

```ts
strategies: ['@tradejs/plugin-trading-signals/example'],
```

Для `TradingSignalsCross` нужны 22 последовательные свечи по 15 минут. Если быстрая средняя пересекает медленную снизу вверх, стратегия открывает длинную позицию, сверху вниз — короткую. Пока позиция открыта, новые сигналы пропускаются. Пример работает только в режиме бэктеста.

Нужны локальный проект с Redis Stack и Timescale и сохранённые свечи BTCUSDT на Bybit с 30 сентября по 5 декабря 2026 года по UTC. В этот период входят 60 дней прогрева. Для отчёта использованы TradeJS CLI и коннекторы 3.1.31-beta.365. Выполните команды в папке проекта. Если ключ Redis уже существует, замените `example` в обеих командах на свободное имя.

````sh
docker compose -f docker-compose.dev.yml exec -T redis redis-cli JSON.SET \
  'users:root:backtests:configs:TradingSignalsCross:example' '

Тест охватывает 29 ноября – 5 декабря по UTC. Вход происходит на открытии следующей свечи. Комиссия тейкера составляет 0,1%, проскальзывание на каждом исполнении — 0,02%, фандинг отключён. Стоп и цель отстоят от расчётной цены на 1% и 2%. При запросе риска 10 USDT расчёт количества учитывает ухудшение цены входа и резерв на издержки при проверке заявки. При ценовом разрыве убыток может превысить расчётный. Пример показывает работу плагина и не гарантирует доходность.

## Собрать из исходников

```sh
corepack enable
yarn install --immutable
yarn checks
yarn pack --out ./plugin.tgz
````

Основной модуль регистрирует только индикаторы. Тесты проверяют ESM, CommonJS, регистрацию в TradeJS, исправления и пропуски свечей, направления пересечений и расчёт количества.
\
'{"INTERVAL":["15"],"MAX_LOSS_VALUE":[10]}' NX

npm run backtest -- --user root --config TradingSignalsCross:example \
--connector bybit --tickers BTCUSDT --timeframe 15 \
--startTime 1795910400000 --endTime 1796515200000 --cacheOnly \
--tests 1 --parallel 1 --backtestPriceMode open --backtestEntryDelayBars 1 \
--executionCosts '{"fees":{"makerRate":0,"takerRate":0.001},"slippage":{"baseBps":2,"spreadMultiplier":0,"marketImpactBps":0,"delayRiskMultiplier":0},"funding":{"enabled":false}}'

````

Тест охватывает 29 ноября – 5 декабря по UTC. Вход происходит на открытии следующей свечи. Комиссия тейкера составляет 0,1%, проскальзывание на каждом исполнении — 0,02%, фандинг отключён. Стоп и цель отстоят от расчётной цены на 1% и 2%. При запросе риска 10 USDT расчёт количества учитывает ухудшение цены входа и резерв на издержки при проверке заявки. При ценовом разрыве убыток может превысить расчётный. Пример показывает работу плагина и не гарантирует доходность.

## Собрать из исходников

```sh
corepack enable
yarn install --immutable
yarn checks
yarn pack --out ./plugin.tgz
````

Основной модуль регистрирует только индикаторы. Тесты проверяют ESM, CommonJS, регистрацию в TradeJS, исправления и пропуски свечей, направления пересечений и расчёт количества.
