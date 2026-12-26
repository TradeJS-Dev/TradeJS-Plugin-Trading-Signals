# Trading Signals for TradeJS

Keep this plugin in its own public TradeJS-Dev repository. Preserve unrelated work and write Git commit messages in English.

- Maintain the GitHub description and Marketplace homepage, package metadata, README.md and README.ru.md together. Keep the optional crossover example backtest-only and separate from the indicator entry point.
- Use Node.js 24 and Yarn 4. Run `yarn install --immutable` and `yarn checks`. Keep tests deterministic and check the published package from a clean consumer.
- Keep CI and automatic npm publication through TradeJS-Workflows v1. Changes to package inputs on main publish a beta. Promote a verified beta on schedule or by manual dispatch. Use the existing GitHub Actions secret and keep credentials out of Git.
- Preserve the dedicated [Marketplace page and interactive backtest](https://tradejs.dev/marketplace/trading-signals#backtest-report). Verify the documented version, both languages, installation and the report after releases. New independent plugins use their own public repositories, stable npm packages, matching version tags and bilingual `tradejsMarketplace` metadata for automatic listing.
