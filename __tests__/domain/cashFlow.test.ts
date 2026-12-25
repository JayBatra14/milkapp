import { summarizeCashFlow } from '../../src/domain/cashFlow';
import { buildSeedData } from '../../src/data/mock/seed';

test('cash flow counts all payment modes and cash outflows while ignoring purchases on credit and previous dues', () => {
  const date = '2026-12-25';
  const seed = buildSeedData(date);
  const summary = (start: string, end: string) =>
    summarizeCashFlow(start, end, seed.payments, seed.agentPayouts, seed.supplierTransactions);

  expect(summary(date, date)).toEqual({ received: 5000, spent: 78000, profit: -73000 });
  expect(summary('2026-12-01', date)).toEqual({ received: 205000, spent: 78000, profit: 127000 });
  expect(summary('2026-11-01', '2026-11-30')).toEqual({ received: 146000, spent: 505000, profit: -359000 });
});

test('a payout paid in the following month belongs to the payment date, including legacy payout fallback', () => {
  const payouts = [
    { agentId: 'agent-1', period: 'monthly' as const, periodStart: '2026-11-01', paidOn: '2026-12-02', amountPaise: 20000 },
    { agentId: 'agent-1', period: 'daily' as const, periodStart: '2026-11-30', amountPaise: 5000 },
  ];
  expect(summarizeCashFlow('2026-11-01', '2026-11-30', [], payouts, []).spent).toBe(5000);
  expect(summarizeCashFlow('2026-12-02', '2026-12-02', [], payouts, []).spent).toBe(20000);
});
