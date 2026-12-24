import { Alert } from 'react-native';
import { customerMapQuery } from '../domain/customerLocation';
import type { Customer } from '../domain/types';
import { useTranslation } from '../i18n';
import { openCustomerMap } from '../utils/whatsapp';
import { IconButton } from './ActionIcon';

export function CustomerMapButton({ customer }: { customer: Customer }) {
  const { t } = useTranslation();
  return (
    <IconButton name="pin" label={`${t('open_maps')} · ${customer.name}`} disabled={!customerMapQuery(customer)}
      onPress={() => void openCustomerMap(customer).catch(() => Alert.alert(t('error'), t('customer_map_failed')))} />
  );
}
