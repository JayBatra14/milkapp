import { useLocalSearchParams } from 'expo-router';
import { CustomerDetail } from '../../../src/components/CustomerDetail';

export default function AgentCustomerDetail() {
  const { customerId = '' } = useLocalSearchParams<{ customerId: string }>();
  return <CustomerDetail customerId={customerId} />;
}
