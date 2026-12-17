import type { Invoice } from './invoice';

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

export function renderInvoiceHtml(invoice: Invoice) {
  const { copy } = invoice;
  function table(columns: string[], rows: Invoice['sections'][number]['rows']) {
    return `<table><thead><tr>${columns.map((label) => `<th scope="col">${escapeHtml(label)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(({ cells }) => `<tr>${cells.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  const sections = invoice.sections.map((section) => {
    const middle = Math.ceil(section.rows.length / 2);
    return `<section class="product">
      <h2>${escapeHtml(section.name)} <small>${escapeHtml(section.rate)}</small></h2>
      <div class="halves">${table(section.columns, section.rows.slice(0, middle))}
        ${middle < section.rows.length ? table(section.columns, section.rows.slice(middle)) : ''}
      </div>
      <div class="product-total"><span>${escapeHtml(copy.invoice_product_total)} · ${escapeHtml(section.totalQuantity)}</span><strong>${escapeHtml(section.totalAmount)}</strong></div>
    </section>`;
  }).join('');
  const totals = invoice.totals.map(([label, value]) =>
    `<div class="total-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(copy.invoice_title)} · ${escapeHtml(invoice.period)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #182b3b; font: 11px/1.3 Arial, "Noto Sans", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { display: flex; justify-content: space-between; align-items: start; gap: 18px; border-top: 4px solid #145c62; border-bottom: 1px solid #9eb8bc; padding: 10px 0; }
  h1 { margin: 2px 0 4px; font-size: 23px; color: #124f55; overflow-wrap: anywhere; }
  .eyebrow { font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: #39717a; }
  .muted, small { color: #435c69; }
  .pay { width: 112px; text-align: center; font-size: 10px; color: #124f55; overflow-wrap: anywhere; flex: none; }
  .pay img { display: block; width: 78px; height: 78px; margin: 0 auto 3px; }
  .pay a { display: block; color: inherit; text-decoration: none; }
  .meta { display: flex; gap: 22px; justify-content: space-between; margin: 10px 0 12px; }
  .meta > div { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .meta .customer { font-size: 15px; font-weight: bold; margin-bottom: 2px; }
  .meta .bill { text-align: right; }
  .product, .summary { break-inside: avoid; page-break-inside: avoid; }
  .product { margin-bottom: 11px; }
  h2 { margin: 0 0 4px; font-size: 14px; color: #124f55; }
  h2 small { font-weight: normal; font-size: 10px; margin-left: 5px; }
  .halves { display: flex; align-items: start; gap: 10px; }
  table { width: calc(50% - 5px); border-collapse: collapse; font-variant-numeric: tabular-nums; table-layout: fixed; }
  th, td { padding: 2px 5px; border: 1px solid #aabec3; text-align: center; overflow-wrap: anywhere; }
  th { background: #e4efef; font-weight: 700; color: #124f55; }
  th:first-child { width: 16%; } th:last-child { width: 32%; } th:last-child, td:last-child { text-align: right; }
  tr:nth-child(even) td { background: #f6f9fa; }
  .product-total { display: flex; justify-content: space-between; padding: 4px 5px; background: #e4efef; color: #124f55; border: 1px solid #aabec3; border-top: none; }
  .summary { max-width: 350px; margin: 12px 0 0 auto; }
  .total-row { display: flex; justify-content: space-between; gap: 12px; padding: 3px 6px; }
  .total-row strong { text-align: right; }
  .balance { margin-top: 4px; padding-block: 7px; color: #124f55; background: #e4efef; border-top: 2px solid #145c62; font-size: 15px; font-weight: 700; }
</style></head><body>
  <header>
    <div><div class="eyebrow">${escapeHtml(copy.invoice_title)}</div><h1>${escapeHtml(invoice.shop)}</h1>
      <div class="muted">${escapeHtml(invoice.shopContact)}</div></div>
    ${invoice.qrUrl ? `<div class="pay"><a href="${escapeHtml(invoice.upiUri)}"><img src="${escapeHtml(invoice.qrUrl)}" alt="UPI QR">
      <strong>${escapeHtml(copy.invoice_pay_upi)}</strong></a>${escapeHtml(invoice.upiId)}</div>` : ''}
  </header>
  <div class="meta">
    <div><div class="customer">${escapeHtml(invoice.customer)}</div><div class="muted">${escapeHtml(invoice.customerContact)}</div>
      ${invoice.agentName ? `<div class="muted">${escapeHtml(copy.customer_agent)} · ${escapeHtml(invoice.agentName)}</div>` : ''}</div>
    <div class="bill"><strong>${escapeHtml(invoice.period)}</strong>
      <div class="muted">${escapeHtml(invoice.periodDates)}</div>
      <div class="muted">${escapeHtml(copy.invoice_reference)} · ${escapeHtml(invoice.billId)}</div>
      ${invoice.issuedDate ? `<div class="muted">${escapeHtml(copy.invoice_date)} · ${escapeHtml(invoice.issuedDate)}</div>` : ''}</div>
  </div>
  ${sections || `<p class="muted">${escapeHtml(copy.invoice_no_deliveries)}</p>`}
  <section class="summary" aria-label="${escapeHtml(copy.invoice_summary)}">
    ${totals}
    <div class="total-row balance"><span>${escapeHtml(invoice.balanceLabel)}</span><strong>${escapeHtml(invoice.balance)}</strong></div>
  </section>
</body></html>`;
}
