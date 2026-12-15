import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { today } from '../domain/dates';
import { parseBottleCount } from '../domain/bottles';
import { orderTotalPaise } from '../domain/deliveries';
import { formatINR, multiplyPaise, toPaise } from '../domain/money';
import type { NotDeliveredReason, Order, Product } from '../domain/types';
import { useUpdateOrder } from '../hooks/useOrders';
import { bottleTrackingEnabled } from '../hooks/useBottles';
import { useTranslation } from '../i18n';

const reasons: NotDeliveredReason[] = ['customer_not_home', 'customer_on_holiday', 'refused', 'other'];
const quantityFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });

export type DeliveryDraft = {
  quantities?: Record<string, string>;
  cash?: string;
  bottles?: string;
};

function parseQuantity(text: string) {
  const value = text.trim();
  return /^(?:\d+(?:[.,]\d{0,6})?|[.,]\d{1,6})$/.test(value) ? Number(value.replace(',', '.')) : NaN;
}

export function DeliveryOrderForm({ order, products, canChangeQuantity, draft, onDraftChange }: {
  order: Order;
  products: ReadonlyMap<string, Product>;
  canChangeQuantity: boolean;
  draft?: DeliveryDraft;
  onDraftChange: (draft?: DeliveryDraft) => void;
}) {
  const { t, language } = useTranslation();
  const update = useUpdateOrder();
  const saving = useRef(false);
  const [cancellation, setCancellation] = useState<{ reason: NotDeliveredReason; note: string }>();
  const isToday = order.date === today();
  const canComplete = isToday && order.status !== 'delivered';
  const canEdit = canComplete && canChangeQuantity;
  const cash = draft?.cash ?? '';
  const bottles = draft?.bottles ?? (order.bottlesGiven?.toString() ?? '');
  const lines = order.items.map((item, index) => {
    const key = `${item.productId}-${index}`;
    const edited = canEdit ? draft?.quantities?.[key] : undefined;
    return { key, text: edited ?? String(item.quantity), item: edited === undefined ? item : { ...item, quantity: parseQuantity(edited) } };
  });
  const items = lines.map((line) => line.item);
  const total = orderTotalPaise(items);
  const validQuantities = Number.isSafeInteger(total) && items.every((item) => Number.isFinite(item.quantity));

  function changeQuantity(key: string, text: string) {
    onDraftChange({ ...draft, quantities: { ...draft?.quantities, [key]: text } });
  }

  async function save(patch: Partial<Order>) {
    if (saving.current || order.date !== today()) return;
    saving.current = true;
    Keyboard.dismiss();
    try {
      await update.mutateAsync({ id: order.id, patch });
      setCancellation(undefined);
      onDraftChange();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      saving.current = false;
    }
  }

  function markDelivered() {
    if (!validQuantities) {
      Alert.alert(t('error'), t('invalid_delivery_quantity'));
      return;
    }
    const enteredCash = cash.trim();
    const cashPaise = toPaise(Number(enteredCash.replace(',', '.')));
    if ((enteredCash && !/^\d+(?:[.,]\d{1,2})?$/.test(enteredCash)) || !Number.isSafeInteger(cashPaise)) {
      Alert.alert(t('error'), t('invalid_delivery_cash'));
      return;
    }
    const bottlesGiven = bottles.trim() ? parseBottleCount(bottles) : 0;
    if (bottleTrackingEnabled && bottlesGiven === undefined) {
      Alert.alert(t('error'), t('invalid_bottle_count'));
      return;
    }
    void save({
      status: 'delivered',
      items,
      cashCollectedPaise: cashPaise,
      ...(bottleTrackingEnabled ? { bottlesGiven } : {}),
      deliveredAt: new Date().toISOString(),
      notDeliveredReason: undefined,
      notDeliveredNote: undefined,
    });
  }

  function undoDelivery() {
    Alert.alert(t('undo_delivery'), t('undo_delivery_prompt'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('confirm'), style: 'destructive',
        onPress: () => void save({ status: 'pending', deliveredAt: undefined, cashCollectedPaise: 0 }),
      },
    ]);
  }

  return (
    <View style={styles.form}>
      {lines.map(({ key, text, item }, index) => {
        const product = products.get(item.productId);
        const name = (language === 'hi' ? product?.nameHi : product?.nameEn) ?? item.productId;
        const unit = product ? t(`unit_${product.unit}`) : '';
        const lineTotal = multiplyPaise(item.unitPricePaise, item.quantity);

        function step(delta: number) {
          const quantity = Number.isFinite(item.quantity) ? item.quantity : order.items[index].quantity;
          changeQuantity(key, String(Number(Math.max(0, quantity + delta).toFixed(6))));
        }

        return (
          <View style={styles.item} key={key}>
            <View style={styles.itemDetails}>
              <Text style={styles.label}>{name}</Text>
              <Text style={styles.secondary}>
                {formatINR(item.unitPricePaise)}{unit ? ` / ${unit}` : ''}
                {item.quantity !== 1 && (
                  <Text style={styles.itemTotal}> · {Number.isSafeInteger(lineTotal) ? formatINR(lineTotal) : '—'}</Text>
                )}
              </Text>
            </View>
            {canEdit ? (
              <View style={styles.stepper}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${t('decrease_quantity')} · ${name}`} disabled={update.isPending} style={styles.step} onPress={() => step(-0.5)}>
                  <Text style={styles.stepText}>−</Text>
                </Pressable>
                <TextInput
                  accessibilityLabel={`${t('quantity')} · ${name}`}
                  style={[styles.input, styles.quantityInput]}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  editable={!update.isPending}
                  value={text}
                  onChangeText={(value) => changeQuantity(key, value)}
                />
                <Pressable accessibilityRole="button" accessibilityLabel={`${t('increase_quantity')} · ${name}`} disabled={update.isPending} style={styles.step} onPress={() => step(0.5)}>
                  <Text style={styles.stepText}>+</Text>
                </Pressable>
              </View>
            ) : <Text style={styles.secondary}>{quantityFormat.format(item.quantity)}{unit ? ` ${unit}` : ''}</Text>}
          </View>
        );
      })}
      {order.status === 'not_delivered' && order.notDeliveredReason && (
        <View>
          <Text style={styles.dangerText}>{t(`reason_${order.notDeliveredReason}`)}</Text>
          {!!order.notDeliveredNote && <Text style={styles.secondary}>{order.notDeliveredNote}</Text>}
        </View>
      )}

      <View style={styles.amounts}>
        <View style={styles.amountRow}>
          <Text style={[styles.label, styles.amountLabel]}>{t('order_amount')}</Text>
          <Text style={[styles.label, styles.amountValue]}>{validQuantities ? formatINR(total) : '—'}</Text>
        </View>
        {canComplete ? (
          <View style={styles.amountRow}>
            <Text style={[styles.secondary, styles.amountLabel]}>{t('cash_collected')}</Text>
            <TextInput accessibilityLabel={t('cash_collected')} style={[styles.input, styles.cashInput]} placeholder="0.00" keyboardType="decimal-pad" value={cash} editable={!update.isPending} onChangeText={(value) => onDraftChange({ ...draft, cash: value })} />
          </View>
        ) : order.status === 'delivered' && !!order.cashCollectedPaise && (
          <View style={styles.amountRow}>
            <Text style={[styles.secondary, styles.amountLabel]}>{t('cash_collected')}</Text>
            <Text style={[styles.secondary, styles.amountValue]}>{formatINR(order.cashCollectedPaise)}</Text>
          </View>
        )}
        {bottleTrackingEnabled && canComplete && (
          <View style={styles.amountRow}>
            <Text style={[styles.secondary, styles.amountLabel]}>{t('bottles_given')}</Text>
            <TextInput accessibilityLabel={t('bottles_given')} style={[styles.input, styles.cashInput]} placeholder="0" keyboardType="number-pad" value={bottles} editable={!update.isPending} onChangeText={(value) => onDraftChange({ ...draft, bottles: value })} />
          </View>
        )}
        {bottleTrackingEnabled && order.status === 'delivered' && order.bottlesGiven !== undefined && (
          <View style={styles.amountRow}>
            <Text style={[styles.secondary, styles.amountLabel]}>{t('bottles_given')}</Text>
            <Text style={[styles.secondary, styles.amountValue]}>{order.bottlesGiven}</Text>
          </View>
        )}
      </View>

      {canComplete && (
        <>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" style={[styles.button, styles.deliver]} disabled={update.isPending} onPress={markDelivered}>
              <Text style={styles.deliverText}>{t('mark_delivered')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!cancellation }} style={[styles.button, styles.danger]} disabled={update.isPending} onPress={() => setCancellation(cancellation ? undefined : {
              reason: order.notDeliveredReason ?? 'customer_not_home', note: order.notDeliveredNote ?? '',
            })}>
              <Text style={styles.dangerText}>{t('cancel_delivery')}</Text>
            </Pressable>
          </View>
          {cancellation && (
            <View style={styles.cancellation}>
              <Text style={styles.label}>{t('reason_for_non_delivery')}</Text>
              {reasons.map((reason) => (
                <Pressable key={reason} accessibilityRole="radio" accessibilityState={{ checked: cancellation.reason === reason }} disabled={update.isPending} style={[styles.reason, cancellation.reason === reason && styles.danger]} onPress={() => setCancellation({ ...cancellation, reason })}>
                  <Text style={styles.dangerText}>{t(`reason_${reason}`)}</Text>
                </Pressable>
              ))}
              <TextInput accessibilityLabel={t('note')} style={styles.input} placeholder={t('note')} value={cancellation.note} editable={!update.isPending} onChangeText={(note) => setCancellation({ ...cancellation, note })} />
              <Pressable accessibilityRole="button" style={[styles.button, styles.danger]} disabled={update.isPending} onPress={() => void save({
                status: 'not_delivered', notDeliveredReason: cancellation.reason,
                notDeliveredNote: cancellation.note.trim() || undefined, cashCollectedPaise: 0,
              })}>
                <Text style={styles.dangerText}>{t('mark_not_delivered')}</Text>
              </Pressable>
            </View>
          )}
        </>
      )}

      {order.status === 'delivered' && isToday && (
        <Pressable accessibilityRole="button" style={[styles.button, styles.undo]} disabled={update.isPending} onPress={undoDelivery}>
          <Text style={styles.label}>{t('undo_delivery')}</Text>
        </Pressable>
      )}
      {update.isPending && <ActivityIndicator accessibilityLabel={t('loading')} color="#2563EB" />}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 8 },
  itemDetails: { flex: 1, minWidth: 85 },
  itemTotal: { color: '#0F172A', fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  secondary: { fontSize: 13, color: '#475569' },
  amounts: { borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 6, gap: 4 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  amountLabel: { flex: 1, includeFontPadding: false },
  amountValue: { textAlign: 'right', includeFontPadding: false, fontVariant: ['tabular-nums'] },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  step: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, fontWeight: '700', color: '#1D4ED8' },
  input: { minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 8, color: '#0F172A', backgroundColor: '#fff' },
  quantityInput: { width: 66, textAlign: 'center', paddingHorizontal: 4 },
  cashInput: { width: '42%', maxWidth: 140, textAlign: 'right', textAlignVertical: 'center', includeFontPadding: false, paddingVertical: 4, fontVariant: ['tabular-nums'] },
  button: { flexGrow: 1, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  deliver: { backgroundColor: '#047857' },
  deliverText: { fontWeight: '700', color: '#fff', textAlign: 'center' },
  danger: { backgroundColor: '#FEE2E2' },
  dangerText: { color: '#991B1B', fontWeight: '700' },
  undo: { backgroundColor: '#F1F5F9' },
  cancellation: { gap: 6, padding: 10, borderWidth: 1, borderColor: '#FECACA', borderRadius: 8 },
  reason: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#FECACA' },
});
