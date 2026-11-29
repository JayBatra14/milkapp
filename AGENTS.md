# Dairy Ledger (AGENTS.md)

This is an Expo/React Native mobile application built for dairy shop owners and delivery agents.

## Project Guidelines & Strict Rules

1. **Expo Go Compatibility**:
   - The application **MUST** run in Expo Go without native build steps (`npx expo run:android` or Xcode/Android Studio).
   - Only use libraries compatible with Expo Go: `@react-native-async-storage/async-storage`, `expo-print`, `expo-sharing`, `expo-file-system`, `expo-linking`, `react-native-calendars`, `eventemitter3`.
   - Never create or edit `ios/` or `android/` directories.

2. **Clean Layered Architecture**:
   - `src/domain/`: Pure TypeScript business logic and entities. **No React imports, no storage, no third-party network libraries**. All monetary calculations are in integer paise (`Paise = number`). Dates are handled in `Asia/Kolkata` as date-only `YYYY-MM-DD` strings.
   - `src/data/repositories/`: Pure TypeScript interfaces defining repository contracts.
   - `src/data/mock/`: Mock implementation with AsyncStorage persistence, 300ms artificial network latency, and an EventEmitter for real-time reactivity.
   - `src/data/index.ts`: The single source of repository exports. Replacing mock data with Supabase requires editing **only** this file.
   - `src/hooks/`: TanStack Query hooks. Screens **must only** consume data via these hooks, never importing from `src/data/mock` directly.
   - `src/store/`: Zustand stores for client-only session and UI state (role, language, unread badge).

3. **Core Business Rules**:
   - Orders snapshot product unit prices at creation time so future price changes do not modify historical order totals.
   - Stopped customers receive no generated orders.
   - Active customer holidays suppress order generation for those dates.
   - Approved agent leaves automatically route orders to the designated substitute agent.
   - Generating a bill twice updates the existing bill rather than duplicating it.
   - Delivered orders carry forward unpaid balances from previous periods and credit payments received.

4. **Commands**:
   ```bash
   npx expo start              # Start the development server
   npx jest __tests__/domain   # Run pure domain unit tests
   npx tsc --noEmit            # TypeScript type checking
   ```
