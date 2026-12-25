import { agentCustomerRepo, authRepo, bottleRepo, customerRepo, demoRepo } from '../../src/data';
import { summarizeAgentBottles } from '../../src/domain/bottles';
import { customerMapQuery } from '../../src/domain/customerLocation';
import { addDays, today } from '../../src/domain/dates';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(async () => {
  await demoRepo.reset();
});

test('agent bottle handoffs can be corrected by day and totaled over a date range', async () => {
  await authRepo.login('user-owner');
  const repo = bottleRepo!;
  const date = today();
  const prior = addDays(date, -1);
  const before = await repo.getAgentHandoffs();
  const entry = { agentId: 'agent-1', date, given: 12, returned: 8 };
  await repo.saveAgentHandoff(entry);
  await repo.saveAgentHandoff({ ...entry, returned: 14 });
  await repo.saveAgentHandoff({ ...entry, date: prior, given: 4, returned: 0 });
  await repo.saveAgentHandoff({ ...entry, agentId: 'agent-2' });
  const entries = await repo.getAgentHandoffs();
  expect(entries).toHaveLength(before.length + 1);
  expect(summarizeAgentBottles(entries, date, date).get('agent-1')).toEqual({ given: 12, returned: 14 });
  expect(summarizeAgentBottles(entries, prior, date).get('agent-1')).toEqual({ given: 16, returned: 14 });
  const historical = summarizeAgentBottles(before.filter((handoff) => handoff.date < prior)).get('agent-1')!;
  expect(summarizeAgentBottles(entries).get('agent-1')).toEqual({
    given: historical.given + 16, returned: historical.returned + 14,
  });
  await expect(repo.saveAgentHandoff({ ...entry, date: addDays(date, 1) })).rejects.toThrow('valid handoff date');
  await expect(repo.saveAgentHandoff({ ...entry, given: 1.5 })).rejects.toThrow('whole bottle counts');
  await authRepo.login('user-ramesh');
  await expect(repo.saveAgentHandoff(entry)).rejects.toThrow('Only the owner');
});

test('a saved pin takes precedence over the address and is visible after switching roles', async () => {
  const pin = { latitude: 27.1767, longitude: 78.0081 };
  await authRepo.login('user-ramesh');
  await expect(customerRepo.update('cust-6', { deliveryLocation: pin })).rejects.toThrow('assigned agent');
  await expect(customerRepo.update('cust-1', { deliveryLocation: pin, name: 'Other name' })).rejects.toThrow('assigned agent');
  await customerRepo.update('cust-1', { deliveryLocation: pin });
  await authRepo.login('user-owner');
  const customer = (await customerRepo.getById('cust-1'))!;
  expect(customerMapQuery(customer)).toBe('27.1767,78.0081');
  await expect(customerRepo.update(customer.id, { deliveryLocation: { latitude: 91, longitude: 0 } })).rejects.toThrow('Invalid customer location');
  const updated = await customerRepo.update(customer.id, { deliveryLocation: { latitude: 0, longitude: 0 } });
  expect(customerMapQuery(updated)).toBe('0,0');
  expect(customerMapQuery({ address: '12, Main Road', landmark: 'Market' })).toBe('12, Main Road, Market, Agra, India');
});

test('an agent can attach a pin while creating a customer', async () => {
  await authRepo.login('user-ramesh');
  const customer = await agentCustomerRepo!.createForCurrentAgent({
    name: '', phone: '', address: 'Old Market', deliveryLocation: { latitude: 27, longitude: 78 },
  });
  expect(customerMapQuery((await customerRepo.getById(customer.id))!)).toBe('27,78');
});
