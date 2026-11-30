# Dairy Ledger (डेयरी लेजर) 🥛

A full-featured mobile application for dairy shop owners and delivery agents, built with **Expo (SDK 58 / latest)**, **Expo Router**, **TypeScript**, **TanStack Query**, and **Zustand**.

Dairy Ledger runs 100% inside **Expo Go** with zero custom native code, using only sanctioned Expo and React Native libraries (`@react-native-async-storage/async-storage`, `expo-print`, `expo-sharing`, `expo-file-system`, `expo-linking`, `react-native-calendars`).

---

## 🚀 Quick Start (Running in Expo Go)

### Prerequisites
- Node.js v20+ or v22+
- Expo Go app on your Android or iOS device (or Android Emulator / iOS Simulator)

### Install Dependencies & Start Dev Server
```bash
cd /home/jaybatra/Documents/milkapp

# Start the Expo development server
npx expo start
```
Scan the displayed QR code with:
- **Android**: Expo Go app camera or in-app scan
- **iOS**: System Camera app (opens Expo Go)

### Running Domain Unit Tests
```bash
npm test
# Or run with Jest directly:
npx jest __tests__/domain
```

### Type Checking
```bash
npx tsc --noEmit
```

---

## 🏛️ Architecture & Separation of Concerns

Dairy Ledger is strictly organized to decouple domain logic, data storage, and the UI layer:

```
src/
├── domain/                  # 100% Pure TypeScript — NO React, NO storage, zero UI dependencies
│   ├── types.ts             # All domain models (Money in integer paise, Dates in IST YYYY-MM-DD)
│   ├── money.ts             # Decimal-safe arithmetic & INR formatting (Paise = integer)
│   ├── dates.ts             # Asia/Kolkata timezone helpers (YYYY-MM-DD calendar operations)
│   ├── orderGeneration.ts   # Pure order generation from standing orders, leaves, holidays
│   └── billing.ts           # Bill calculation, carry-forward, FIFO payment allocation, running balance
│
├── data/
│   ├── repositories/        # TypeScript interfaces defining repository contracts
│   │   ├── AuthRepo.ts, AgentRepo.ts, CustomerRepo.ts, ProductRepo.ts
│   │   ├── StandingOrderRepo.ts, OrderRepo.ts, HolidayRepo.ts, LeaveRepo.ts
│   │   ├── BillRepo.ts, PaymentRepo.ts, NotificationRepo.ts, SettingsRepo.ts
│   │   └── index.ts
│   │
│   ├── mock/                # Mock implementations with in-memory state + AsyncStorage persistence
│   │   ├── store.ts         # In-memory store + EventEmitter3 + 300ms artificial network delay
│   │   ├── seed.ts          # Complete seed data dynamically generated relative to today
│   │   └── Mock*Repo.ts     # Concrete mock repository classes
│   │
│   └── index.ts             # ⭐️ THE SINGLE SWAP POINT: exports active repositories
│
├── hooks/                   # TanStack Query hooks that screens consume (never import mock directly!)
│   ├── useAuth.ts, useAgents.ts, useCustomers.ts, useProducts.ts
│   ├── useOrders.ts, useStandingOrders.ts, useHolidays.ts, useLeaves.ts
│   ├── useBills.ts, usePayments.ts, useNotifications.ts, useSettings.ts, useDashboard.ts
│
├── store/                   # Zustand stores for client-only UI/session state
│   ├── authStore.ts         # Authenticated user, role, loading
│   └── uiStore.ts           # Language ('en' | 'hi'), unread notification counter
│
├── i18n/                    # Localization (English and Hindi)
│   ├── en.ts, hi.ts, index.ts
│
└── utils/                   # Utilities
    ├── pdf.ts               # expo-print & expo-sharing invoice generation with UPI QR code
    ├── whatsapp.ts          # expo-linking for WhatsApp share & direct phone dialer
    └── csv.ts               # expo-file-system & expo-sharing CSV exports
```

---

## 🔄 How to Swap to a Real Backend (e.g. Supabase)

The entire application relies on repository interfaces in `src/data/repositories/`. Screens **never** interact with storage directly.

To migrate from Mock Data to Supabase:
1. Create folder `src/data/supabase/`.
2. Implement each interface from `src/data/repositories/` (e.g. `SupabaseOrderRepo.ts`, `SupabaseBillRepo.ts`).
3. Open `src/data/index.ts` and change the exports:

```typescript
// src/data/index.ts

// BEFORE (Mock Data):
export { mockOrderRepo as orderRepo } from './mock/MockOrderRepo';
export { mockBillRepo as billRepo } from './mock/MockBillRepo';

// AFTER (Supabase):
export { supabaseOrderRepo as orderRepo } from './supabase/SupabaseOrderRepo';
export { supabaseBillRepo as billRepo } from './supabase/SupabaseBillRepo';
```
4. **Zero screen code, zero hooks, and zero domain logic need to change!**

---

## 🧪 Testing the Roles with Mock Data

### Demo Login
On the login screen:
- **Continue as Owner**: Logs in as Ram Prasad (Shop Owner) with access to the dashboard, customers, agents, products, calendar, leaves, billing, payments, reports, and settings.
- **Continue as Delivery Agent**: Pick any of the 3 seeded agents:
  - **Ramesh Kumar** (Civil Lines, Agra)
  - **Suresh Singh** (Tajganj, Agra)
  - **Mahesh Yadav** (Sikandra, Agra)

### Demo Tools
In **Settings > Demo tools**:
- **Switch Role**: Returns to role selection without clearing data.
- **Fast-forward**: Generate pending orders for any future date (e.g. tomorrow or next week).
- **Reset Demo Data**: Wipes local storage and restores the fresh dynamic seed dataset.

## 📱 UI & Navigation Features

- **Tab bar safe areas**. The Owner and Agent tab bars reserve the device’s bottom inset and use short, single-line labels.
- **Interactive Calendar Pickers**: Agent leave requests and customer holiday additions feature interactive modal calendars powered by `react-native-calendars` for smooth, touch-friendly date range selection.
- **Detail screens**. Each role has a stack with a nested tab navigator. Orders, customer profiles, bills, and owner utilities open on the stack with Back navigation.
- **Zero-Redirect Auth Guard**: Segment-aware route matching (`useSegments()`) ensures seamless navigation across sub-screens without accidental redirections back to root or dashboard.

---

## 📋 End-to-End Verification Test Script

Follow these 3 steps to verify the entire system loop:

### Step 1: Delivery Agent marks an order delivered
1. Open the app and choose **"Continue as Delivery Agent"** → select **"Ramesh Kumar"**.
2. On **Today's Deliveries**, tap on **Rajesh Sharma's** morning order.
3. Tap **"Mark Delivered"** (optionally adjust quantity or enter Rs 100 in Cash Collected).
4. Notice the order card turns green and progress advances (e.g., 1 of 5 delivered).

### Step 2: Owner sees real-time updates on Dashboard
1. Go to **Settings** → tap **"Switch Role"** → select **"Continue as Owner"**.
2. Look at the **Dashboard**:
   - Delivered count immediately reflects the delivery marked in Step 1.
   - Ramesh Kumar's progress bar shows the updated percentage.
   - Cash collected reflects the entered cash amount.

### Step 3: Owner generates and shares monthly Bill
1. Tap the **Billing** tab.
2. Select the current month so the delivery and optional cash from Step 1 are included.
3. Locate **Rajesh Sharma** and tap **"Generate Bill"** (or tap **"Generate All Bills"**).
4. Tap **"View & Share PDF"** on the generated bill:
   - Check the itemized table and confirm that any cash collected appears under payments received.
   - Tap **"Share PDF"** to generate the PDF and open the native share sheet.
   - Tap **"Share on WhatsApp"** to test pre-filled WhatsApp billing summary.
