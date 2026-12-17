import type { buildAgentBillSummary } from '../domain/agentBillSummary';
import { formatDate, formatMonthYear } from '../domain/dates';
import { formatINR } from '../domain/money';
import type { DateString, ShopSettings } from '../domain/types';
import type { TranslationKeys } from '../i18n/en';
import { escapeHtml as escape } from './invoiceHtml';

export const agentBillStatusKeys = {
  missing: 'bill_not_generated',
  paid: 'bill_status_paid',
  partial: 'bill_status_partially_paid',
  pending: 'status_pending',
} as const;

export function renderAgentBillSummaryHtml(
  summary: ReturnType<typeof buildAgentBillSummary>, shop: ShopSettings, agentName: string,
  cutoff: DateString, t: (key: TranslationKeys) => string,
) {
  const headings = ['customer_name', 'invoice_reference', 'bill_total', 'invoice_delivery_days', 'last_payment', 'invoice_payment_status'] as const;
  const rows = summary.rows.map((row) => [
    row.customer.name,
    row.bill ? `${row.bill.id} · ${formatMonthYear(row.bill.periodStart)}` : '-',
    row.bill ? formatINR(row.pendingPaise) : '-',
    row.bill ? String(row.days) : '-',
    row.lastPayment ? formatDate(row.lastPayment) : '-',
    t(agentBillStatusKeys[row.status]),
  ]);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escape(t('agent_bill_summary'))}</title>
    <style>
      @page{size:A4;margin:13mm}
      body{font:12px/1.45 Arial,sans-serif;color:#182b3b;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      header{border-top:4px solid #145c62;border-bottom:1px solid #aac0c3;padding:10px 0;margin-bottom:14px}
      h1{color:#124f55;margin:0;font-size:23px} h2{margin:0 0 3px;font-size:16px}
      .meta{color:#435c69} .totals{display:flex;justify-content:space-between;gap:16px;padding:8px 10px;background:#e4efef;margin:12px 0}
      table{width:100%;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums}
      th,td{padding:5px;border-bottom:1px solid #c6d5d8;vertical-align:top;text-align:left;overflow-wrap:anywhere}
      thead{display:table-header-group} th{background:#e4efef;color:#124f55}
      tr{break-inside:avoid;page-break-inside:avoid} tr:nth-child(even) td{background:#f6f9fa}
      th:nth-child(1){width:21%} th:nth-child(2){width:24%} th:nth-child(3){width:14%}
      th:nth-child(3),td:nth-child(3),th:nth-child(4),td:nth-child(4){text-align:right}
    </style></head><body>
    <header><h1>${escape(shop.shopName)}</h1><div class="meta">${escape([shop.address, shop.phone].filter(Boolean).join(' · '))}</div></header>
    <h2>${escape(t('agent_bill_summary'))} · ${escape(agentName)}</h2>
    <div class="meta">${escape(t('summary_as_of'))} ${escape(formatDate(cutoff))}</div>
    <div class="totals"><strong>${escape(t('summary_bills'))} · ${summary.count}</strong><strong>${escape(t('bill_total'))} · ${escape(formatINR(summary.pendingPaise))}</strong></div>
    <table><thead><tr>${headings.map((key) => `<th scope="col">${escape(t(key))}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </body></html>`;
}
