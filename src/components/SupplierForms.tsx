import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { formatDate, today } from '../domain/dates';
import { formatINR, toPaise } from '../domain/money';
import { supplierPurchaseAmounts, type Supplier, type SupplierRate, type SupplierTransaction, type SupplierTransactionInput } from '../domain/suppliers';
import type { DateString, PaymentMode, Product } from '../domain/types';
import { useSupplierChange } from '../hooks/useSuppliers';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';

type RateDraft = { kind: SupplierRate['kind']; fixed: string; fat: string; snf: string };
const blankRate: RateDraft = { kind: 'fixed', fixed: '', fat: '', snf: '' };
const modes: PaymentMode[] = ['cash', 'upi', 'bank', 'cheque'];
const rupees = (paise: number) => (paise / 100).toFixed(2);

function parseMoney(text: string) {
  const value = text.trim().replace(',', '.');
  const paise = toPaise(Number(value));
  return /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value) && Number.isSafeInteger(paise) ? paise : undefined;
}

function parseDecimal(text: string) {
  const value = text.trim().replace(',', '.');
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN;
}

function Field({ label, value, onChange, keyboardType = 'default', disabled }: {
  label: string; value: string; onChange: (value: string) => void;
  keyboardType?: 'default' | 'phone-pad' | 'decimal-pad'; disabled: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.caption}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
        style={styles.input} keyboardType={keyboardType} editable={!disabled} />
    </View>
  );
}

function Choice({ text, selected, onPress, disabled }: { text: string; selected: boolean; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} style={[styles.chip, selected && styles.selected]}
      onPress={onPress} disabled={disabled}><Text style={selected ? styles.link : styles.caption}>{text}</Text></Pressable>
  );
}

function Save({ onPress, saving }: { onPress: () => void; saving: boolean }) {
  const { t } = useTranslation();
  return (
    <Pressable accessibilityRole="button" disabled={saving} style={styles.save} onPress={onPress}>
      {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
    </Pressable>
  );
}

export function SupplierForm({ supplier, products, onClose }: { supplier?: Supplier; products: Product[]; onClose: () => void }) {
  const { t, language } = useTranslation();
  const save = useSupplierChange();
  const busy = useRef(false);
  const [details, setDetails] = useState({
    name: supplier?.name ?? '', code: supplier?.code ?? '', phone: supplier?.phone ?? '', address: supplier?.address ?? '', note: supplier?.note ?? '',
  });
  const [rates, setRates] = useState<Record<string, RateDraft>>(() => Object.fromEntries((supplier?.rates ?? []).map((rate) => [
    rate.productId, rate.kind === 'fixed' ? { ...blankRate, fixed: rupees(rate.unitPaise) } :
      { ...blankRate, kind: rate.kind, fat: rupees(rate.fatPaise), snf: rate.snfPaise === undefined ? '' : rupees(rate.snfPaise) },
  ])));
  const [selected, setSelected] = useState(supplier?.rates[0]?.productId ?? '');
  const rate = rates[selected];
  const available = products.filter((product) => !product.isArchived || supplier?.rates.some((entry) => entry.productId === product.id));
  const fields = [
    ['name', 'supplier_name'], ['code', 'supplier_code'], ['phone', 'customer_phone'],
    ['address', 'customer_address'], ['note', 'note'],
  ] as const;

  function changeRate(patch: Partial<RateDraft>) {
    setRates((previous) => ({ ...previous, [selected]: { ...previous[selected], ...patch } }));
  }

  async function submit() {
    if (busy.current) return;
    const results: SupplierRate[] = [];
    for (const [productId, draft] of Object.entries(rates)) {
      const fixed = parseMoney(draft.fixed);
      const fat = parseMoney(draft.fat);
      const snf = parseMoney(draft.snf);
      if (draft.kind === 'fixed' && fixed !== undefined) results.push({ productId, kind: 'fixed', unitPaise: fixed });
      else if (draft.kind === 'fat_snf' && fat !== undefined && (!draft.snf.trim() || snf !== undefined)) {
        results.push({ productId, kind: 'fat_snf', fatPaise: fat, snfPaise: snf });
      } else {
        setSelected(productId);
        Alert.alert(t('error'), t('supplier_rate_required'));
        return;
      }
    }
    if (!details.code.trim() || !details.name.trim() || !results.length) {
      Alert.alert(t('error'), t('supplier_details_required'));
      return;
    }
    busy.current = true;
    try {
      await save.mutateAsync({ action: 'saveSupplier', id: supplier?.id, details: {
        name: details.name.trim(), code: details.code.trim(), phone: details.phone.trim(),
        address: details.address.trim(), note: details.note.trim() || undefined, rates: results,
      } });
      onClose();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
    }
  }

  return (
    <DeliverySheet title={t(supplier ? 'edit_supplier' : 'add_supplier')} onClose={() => { if (!busy.current) onClose(); }}>
      {fields.map(([field, key]) => <Field key={field} label={t(key)} value={details[field]} disabled={save.isPending}
        keyboardType={field === 'phone' ? 'phone-pad' : 'default'}
        onChange={(value) => setDetails((previous) => ({ ...previous, [field]: value }))} />)}
      <Text style={styles.label}>{t('supplier_products')}</Text>
      {!available.length && <Text style={styles.caption}>{t('supplier_no_catalog_products')}</Text>}
      <View style={styles.choices}>
        {available.map((product) => <Choice key={product.id} disabled={save.isPending} selected={selected === product.id}
          text={`${language === 'hi' ? product.nameHi : product.nameEn}${rates[product.id] ? ' ✓' : ''}`}
          onPress={() => {
            setSelected(product.id);
            setRates((previous) => previous[product.id] ? previous : { ...previous, [product.id]: blankRate });
          }} />)}
      </View>
      {rate && (
        <View style={styles.panel}>
          <View style={styles.choices}>
            <Choice text={t('supplier_fixed')} disabled={save.isPending} selected={rate.kind === 'fixed'} onPress={() => changeRate({ kind: 'fixed' })} />
            <Choice text={t('supplier_fat_snf')} disabled={save.isPending} selected={rate.kind === 'fat_snf'} onPress={() => changeRate({ kind: 'fat_snf' })} />
          </View>
          {rate.kind === 'fixed' ? <Field label={t('product_price')} keyboardType="decimal-pad" disabled={save.isPending}
            value={rate.fixed} onChange={(fixed) => changeRate({ fixed })} /> : (
            <>
              <Field label={t('supplier_fat_rate')} keyboardType="decimal-pad" disabled={save.isPending} value={rate.fat} onChange={(fat) => changeRate({ fat })} />
              <Field label={t('supplier_snf_rate')} keyboardType="decimal-pad" disabled={save.isPending} value={rate.snf} onChange={(snf) => changeRate({ snf })} />
            </>
          )}
          <Pressable accessibilityRole="button" style={styles.control} disabled={save.isPending} onPress={() => {
            setRates((previous) => {
              const next = { ...previous };
              delete next[selected];
              return next;
            });
            setSelected('');
          }}><Text style={styles.link}>{t('supplier_remove_product')}</Text></Pressable>
        </View>
      )}
      <Save saving={save.isPending} onPress={() => void submit()} />
    </DeliverySheet>
  );
}

export function SupplierTransactionForm({ supplier, products, purchase, transaction, onClose, onSaved }: {
  supplier: Supplier; products: Product[]; purchase: boolean; transaction?: SupplierTransaction;
  onClose: () => void; onSaved: (date: DateString) => void;
}) {
  const { t, language } = useTranslation();
  const save = useSupplierChange();
  const busy = useRef(false);
  const oldPurchase = transaction?.kind === 'purchase' ? transaction : undefined;
  const rates = new Map(supplier.rates.map((rate) => [rate.productId, rate]));
  if (oldPurchase) rates.set(oldPurchase.productId, oldPurchase.rate);
  const [productId, setProductId] = useState(oldPurchase?.productId ?? supplier.rates[0]?.productId ?? '');
  const [quantity, setQuantity] = useState(oldPurchase ? String(oldPurchase.quantity) : '');
  const [fat, setFat] = useState(oldPurchase?.fat === undefined ? '' : String(oldPurchase.fat));
  const [snf, setSnf] = useState(oldPurchase?.snf === undefined ? '' : String(oldPurchase.snf));
  const [date, setDate] = useState(transaction?.date ?? today());
  const [dateOpen, setDateOpen] = useState(false);
  const [amount, setAmount] = useState(transaction && !oldPurchase ? rupees(transaction.amountPaise) : '');
  const [mode, setMode] = useState<PaymentMode>(transaction && transaction.kind !== 'purchase' ? transaction.mode : 'cash');
  const [advance, setAdvance] = useState(transaction?.kind === 'advance');
  const [note, setNote] = useState(transaction?.note ?? '');
  const rate = rates.get(productId);
  const unit = products.find((product) => product.id === productId)?.unit;
  const qty = parseDecimal(quantity);
  const fatValue = rate?.kind === 'fat_snf' ? parseDecimal(fat) : undefined;
  const snfValue = rate?.kind === 'fat_snf' && rate.snfPaise !== undefined ? parseDecimal(snf) : undefined;

  function purchaseAmounts() {
    if (!rate) throw new Error(t('supplier_rate_required'));
    return supplierPurchaseAmounts(rate, qty, fatValue, snfValue);
  }

  let preview: ReturnType<typeof supplierPurchaseAmounts> | undefined;
  if (purchase && rate && quantity) {
    try { preview = purchaseAmounts(); } catch { /* The form can still be incomplete. */ }
  }
  const unitPaise = rate?.kind === 'fixed' ? rate.unitPaise : preview?.unitPaise;

  async function submit() {
    if (busy.current) return;
    const common = { date, note: note.trim() || undefined };
    let details: SupplierTransactionInput;
    try {
      if (purchase) {
        purchaseAmounts();
        details = { ...common, kind: 'purchase', productId, quantity: qty, fat: fatValue, snf: snfValue };
      } else {
        const amountPaise = parseMoney(amount);
        if (amountPaise === undefined || amountPaise <= 0) throw new Error(t('customer_entry_amount_error'));
        details = { ...common, kind: advance ? 'advance' : 'payment', amountPaise, mode };
      }
      busy.current = true;
      await save.mutateAsync({ action: 'saveTransaction', supplierId: supplier.id, id: transaction?.id, details });
      onSaved(date);
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
    }
  }

  return (
    <DeliverySheet title={t(transaction ? 'edit_supplier_transaction' : purchase ? 'add_supplier_purchase' : 'pay_supplier')}
      onClose={() => { if (!busy.current) onClose(); }}>
      <Pressable accessibilityRole="button" style={[styles.input, styles.control]} disabled={save.isPending} onPress={() => setDateOpen(!dateOpen)}>
        <Text style={styles.link}>{t('entry_date')} · {formatDate(date)} ▾</Text>
      </Pressable>
      {dateOpen && <Calendar current={date} maxDate={today()} markedDates={{ [date]: { selected: true } }} onDayPress={({ dateString }) => {
        setDate(dateString);
        setDateOpen(false);
      }} />}
      {purchase ? (
        <>
          <View style={styles.choices}>
            {[...rates.values()].map((option) => {
              const product = products.find((entry) => entry.id === option.productId);
              return <Choice key={option.productId} text={(language === 'hi' ? product?.nameHi : product?.nameEn) ?? option.productId}
                disabled={save.isPending} selected={productId === option.productId} onPress={() => setProductId(option.productId)} />;
            })}
          </View>
          <Field label={unit ? `${t('quantity')} (${t(`unit_${unit}`)})` : t('quantity')}
            value={quantity} onChange={setQuantity} keyboardType="decimal-pad" disabled={save.isPending} />
          {rate?.kind === 'fat_snf' && (
            <>
              <Field label="FAT %" value={fat} onChange={setFat} keyboardType="decimal-pad" disabled={save.isPending} />
              {rate.snfPaise !== undefined && <Field label="SNF %" value={snf} onChange={setSnf} keyboardType="decimal-pad" disabled={save.isPending} />}
            </>
          )}
          {unitPaise !== undefined && (
            <Text style={styles.caption}>{t('product_price')} · {formatINR(unitPaise)}</Text>
          )}
          <Text style={styles.label}>{t('supplier_purchase_total')} · {preview ? formatINR(preview.amountPaise) : '—'}</Text>
        </>
      ) : (
        <>
          <View style={styles.choices}>
            <Choice text={t('supplier_payment')} selected={!advance} disabled={save.isPending} onPress={() => setAdvance(false)} />
            <Choice text={t('supplier_advance')} selected={advance} disabled={save.isPending} onPress={() => setAdvance(true)} />
          </View>
          <Field label={t('payment_amount')} value={amount} onChange={setAmount} keyboardType="decimal-pad" disabled={save.isPending} />
          <Text style={styles.caption}>{t('payment_mode')}</Text>
          <View style={styles.choices}>
            {modes.map((option) => <Choice key={option} text={t(`payment_${option}`)} selected={mode === option}
              disabled={save.isPending} onPress={() => setMode(option)} />)}
          </View>
        </>
      )}
      <Field label={t('note')} value={note} onChange={setNote} disabled={save.isPending} />
      <Save saving={save.isPending} onPress={() => void submit()} />
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  caption: { color: '#475569', fontSize: 13 },
  label: { color: '#0F172A', fontWeight: '700' },
  input: { minHeight: 44, color: '#0F172A', borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, paddingHorizontal: 10 },
  control: { minHeight: 44, justifyContent: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 8, backgroundColor: '#F1F5F9' },
  selected: { backgroundColor: '#DBEAFE' },
  panel: { gap: 8, padding: 9, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  link: { color: '#1D4ED8', fontWeight: '700' },
  save: { minHeight: 44, backgroundColor: '#1D4ED8', justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  saveText: { color: '#fff', fontWeight: '700' },
});
