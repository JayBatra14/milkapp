# Dairy Ledger (AGENTS.md)

Dairy Ledger is an Expo and React Native app for dairy shop owners and delivery agents. See [README.md](README.md) for setup and feature navigation.

## Expo Go

- Keep the app runnable in Expo Go. Use Expo SDK-compatible libraries and the existing package toolchain. The approved device integrations are AsyncStorage, Expo Print, Expo Sharing, Expo FileSystem, Expo Linking, Expo Location for foreground customer pin capture, and React Native Calendars. Mock change notifications use EventEmitter3.
- Do not create or edit `ios/` or `android/`, or require `npx expo run:android`, Xcode, or Android Studio to run the app.

## Architecture

- Keep `src/domain/` pure TypeScript with no React, storage, or network dependencies. Store money in integer paise and business dates as `YYYY-MM-DD` in Asia/Kolkata.
- Define data contracts in `src/data/repositories/index.ts`. Select implementations in `src/data/index.ts`. Mock repositories persist via AsyncStorage, simulate latency, and emit change events. Hosted repositories live in `src/data/supabase/`. An optional repository or capability must be handled by the UI when unavailable.
- Screens and components consume data through TanStack Query hooks in `src/hooks/`. Update shared query keys and change subscriptions when a mutation affects several screens. Zustand is for session and UI preferences. Add interface copy to both English and Hindi translations.

## Delivery, customer, and billing rules

- Generated orders use recurring orders, skip stopped customers and dates on customer holiday, and route approved agent leaves to the designated substitute. Single-day skips hide pending deliveries without altering completed ones. The agent's saved route order determines the ordering in Today.
- Orders snapshot unit prices, including customer-specific rates. Updates to catalog or customer rates affect new order lines. Monthly bulk entry works through the same order repositories.
- Customer accounts record previous dues, advances, and payments. Monthly bill generation updates the existing bill for that period and accounts for unpaid balances and payments received.
- Customer map actions prefer a valid saved pin and fall back to the street address. GPS capture requests foreground permission on demand. The owner can save a pin and an active agent can save one for an assigned customer. Validate coordinates at the repository boundary.
- Customer bottles given come from delivered orders. The owner can adjust the pending customer balance. Agent bottle handoffs record total given and returned per agent per date. An edit replaces that day's counts and returns can come from earlier days. Agent Deliveries and the Bottle Returns card share the handoff query. Keep customer bottle balances and agent handoffs distinct.

## Supplier and purchase rules

- Supplier rates use catalog products and are configured per supplier. A rate is fixed or calculated from FAT and optional SNF. Historical purchases preserve their rate snapshots when edited for the same supplier and product.
- Purchase, payment, and advance entries use the supplier ledger. Payments and advances reduce the amount owed and any excess carries forward as advance credit. Show advances paid, amount owed, and advance credit in the monthly bill cycle. Archiving a supplier preserves transaction history.
- Suppliers, purchases, agent payouts, bottle tracking, customer pins, agent customer creation, delivery route and skip tools, customer-specific rates, and monthly bulk entry are currently demo capabilities. The hosted backend requires its own repository and persistence support for these features.

## Navigation

- Keep owner and agent tab bars inset-aware for Android navigation and iOS home indicators. Register primary tabs in each role's `(tabs)/_layout.tsx`. Place detail routes in the role's outer stack with Back navigation.
- Preserve the segment-aware auth guard in `app/_layout.tsx`. Use calendar pickers for date input and maintain accessible labels for icon actions.

## Verification

```bash
npm ci --legacy-peer-deps
npx expo start
npm test -- --runInBand
npx jest __tests__/domain
npx tsc --noEmit
```
