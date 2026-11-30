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

4. **Navigation & UI Best Practices**:
   - **Safe Area Insets for Tabs**: Both `app/(agent)/_layout.tsx` and `app/(owner)/_layout.tsx` dynamically compute `tabBarHeight` and `paddingBottom` using `useSafeAreaInsets().bottom` (`Math.max(insets.bottom, 10)`), preventing overlap with Android 3-button navigation bars and iOS home indicators.
   - **Expo Router Tabs Sub-Routes**: Non-tab screens located in tab groups (`customers/[customerId]`, `billing/[billId]`, `today/[orderId]`, `agents/index`, etc.) are registered in `<Tabs>` using `options={{ href: null, tabBarStyle: { display: 'none' } }}` so Expo Router routes to them without bouncing back to default tab indexes.
   - **Segment-Aware Auth Routing**: Root navigator (`app/_layout.tsx`) checks `useSegments()[0]` before issuing `router.replace` calls to avoid redirecting users who are actively browsing inside `(owner)` or `(agent)` routes.
   - **Interactive Calendar Selection**: Date inputs for leaves and holidays utilize modal `react-native-calendars` pickers, ensuring date format compliance (`YYYY-MM-DD`) and preventing user input typos.

5. **Commands**:
   ```bash
   npx expo start              # Start the development server
   npx jest __tests__/domain   # Run pure domain unit tests
   npx tsc --noEmit            # TypeScript type checking
   ```
