# Dairy Ledger

Dairy Ledger is an Expo SDK 58 and React Native app for dairy shop owners and delivery agents. The app uses Expo Router for navigation, TypeScript for domain logic, TanStack Query for data, and Zustand for session and UI state.

## Run in Expo Go

Use an Expo Go version that supports SDK 58 and Node.js 22.13 or later in the 22 line, or 24.3 or later in the 24 line. Run these commands from the repository root.

```bash
npm ci --legacy-peer-deps
npx expo start
```

The install flag accommodates the project's existing Jest peer-dependency mismatch. Scan the QR code in Expo Go on Android or with the Camera app on iOS.

```bash
npm test -- --runInBand
npx jest __tests__/domain
npx tsc --noEmit
```

## Demo and hosted data

Demo mode is the default. Set `EXPO_PUBLIC_DATA_BACKEND=mock` in `.env.local` to select it explicitly. Choose the owner or one of the seeded agents at sign-in. Changes persist on the device and remain available when switching roles on that device. **Settings → Demo tools** can generate scheduled orders for a future date or reset the device's demo data.

For shared hosted data and staff email/password sign-in, follow the [Supabase setup guide](supabase/README.md). Suppliers and purchases, agent payouts, bottle tracking, customer location pins, agent customer creation, route ordering and single-day skips, customer-specific rates, and monthly bulk entry currently require demo mode.

## Owner workflows

- **Dashboard** shows delivery progress, scheduled product quantities by date, upcoming and current agent leave and customer holidays, and daily and monthly agent deliveries by product, count, and value. Use **Agent Deliveries** to record or correct bottles handed to an agent and bottles returned to the shop for a date. **Bottle Returns** shows all-time agent handoff totals with a per-agent breakdown, alongside customer bottles given and pending.
- **Calendar** lets the owner review and edit existing orders by date, customer, or agent. **Agents** contains route ordering and each agent's payout and payment history.
- **Customers** contains customer profiles, recurring orders, monthly bulk entry, individual product rates, and the customer account ledger. The owner can adjust a customer's pending bottle count. From **Edit Customer**, use **Use current location** at the delivery entrance and tap **Save**. The map button opens the saved pin or uses the street address when no pin is saved.
- **Billing** generates or updates monthly itemized bills. Open the bill preview to share a PDF through the device share sheet, including WhatsApp where available. Billing also has a consolidated outstanding report by delivery agent.
- **Suppliers** manages suppliers and purchase rates, payments and advances, transaction history, and monthly bill cycles. The bill cycle shows opening balance or credit, purchases, payments, advances paid, amount owed, and advance credit.
- **Purchase** records purchases against a supplier's products and rates. Rates can be fixed or based on FAT and optional SNF. The history shows daily or monthly purchases grouped by supplier, with quantities, rates, and totals. Editing or deleting a purchase updates the same supplier ledger used by the dues view.

## Delivery agent workflows

- **Today** lists deliveries in the agent's saved route order and lets the agent reorder that route. The agent can update quantities when permitted, add products, mark a delivery complete, cancel, or skip a customer's deliveries for the selected day. The calendar provides a view of deliveries by date.
- **Customers** offers call, map, and WhatsApp actions. Agents can add customers and capture or update a delivery pin for their assigned customers. Location capture uses foreground permission through `expo-location`.
- **Customer details** lets the owner and agent record previous dues, advances, and payments with a date, payment mode, and optional notes. The profile shows the account balance and history.
- **Leave** lets agents request leave. Approved leave routes scheduled orders to the designated substitute.

## Code layout

- `app/` contains the owner and agent route groups, each with a stack and tab navigator.
- `src/domain/` contains pure TypeScript rules for order generation, pricing, billing, routes, bottle counts, customer locations, and supplier balances. Money is stored in integer paise. Business dates are date-only strings in Asia/Kolkata.
- `src/data/repositories/index.ts` defines repository contracts. `src/data/index.ts` selects the mock or hosted implementations. The mock implementation persists to AsyncStorage and emits change events. Hosted repositories and migrations live in `src/data/supabase/` and `supabase/`.
- `src/hooks/` exposes queries and mutations to screens. Shared views live in `src/components/`, session and UI state in `src/store/`, and English and Hindi strings in `src/i18n/`.

## Smoke test in Expo Go

1. In demo mode, sign in as the owner and record an agent bottle handoff for today. Update the same record and confirm **Bottle Returns** and its per-agent breakdown reflect the corrected counts.
2. Open a supplier, record a purchase and an advance, and verify **Purchase → Supplier dues** agrees with the supplier's monthly bill cycle.
3. Save a customer's pin while at the delivery entrance. Switch roles on the same phone and open the customer's map action.
4. Mark a delivery complete as an agent. Switch to the owner, generate the monthly bill, and open the PDF preview and share sheet.
