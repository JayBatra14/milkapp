import { agentRepo, authRepo, demoRepo, orderRepo } from '../../src/data';
import { today } from '../../src/domain/dates';
import { localizeDemoText } from '../../src/i18n/demoText';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(() => demoRepo.reset());

test('a cancelled delivery must be restored before an agent can edit and complete it', async () => {
  await authRepo.login('user-ramesh');
  const [order] = await orderRepo.getByAgent('agent-1', today());
  await orderRepo.update(order.id, { status: 'not_delivered', notDeliveredReason: 'refused' });
  await expect(orderRepo.update(order.id, { status: 'delivered' })).rejects.toThrow('Undo the cancellation');
  await expect(orderRepo.update(order.id, { status: 'pending', bottlesGiven: 1 })).rejects.toThrow('Undo the cancellation');
  const restored = await orderRepo.update(order.id, {
    status: 'pending', notDeliveredReason: undefined, notDeliveredNote: undefined,
  });
  expect(restored.status).toBe('pending');
  expect(restored.notDeliveredReason).toBeUndefined();
  await expect(orderRepo.update(order.id, { status: 'delivered', bottlesGiven: 1 })).resolves.toMatchObject({
    status: 'delivered', bottlesGiven: 1,
  });
});

test('agents can edit their own contact details and pin without getting roster or other profile access', async () => {
  await authRepo.login('user-ramesh');
  const location = { latitude: 27, longitude: 78 };
  await agentRepo.update('agent-1', { name: 'Updated name', phone: '9000000000', area: 'New area', location });
  expect((await authRepo.getCurrentSession())?.user).toMatchObject({ name: 'Updated name', phone: '9000000000' });
  await expect(agentRepo.update('agent-2', { area: 'New address' })).rejects.toThrow('own profile');
  await expect(agentRepo.update('agent-1', { isActive: false })).rejects.toThrow('own profile');
  await authRepo.login('user-suresh');
  expect((await agentRepo.getById('agent-1'))?.location).toBeUndefined();
  await authRepo.login('user-owner');
  expect((await agentRepo.getById('agent-1'))?.location).toEqual(location);
});

test('Hindi display uses known demo translations and an explicit Hindi name where provided', () => {
  expect(localizeDemoText('hi', 'Rajesh Sharma')).toBe('राजेश शर्मा');
  expect(localizeDemoText('hi', 'Family ceremony')).toBe('पारिवारिक समारोह');
  expect(localizeDemoText('hi', 'Updated name', 'नया नाम')).toBe('नया नाम');
  expect(localizeDemoText('hi', 'Custom reason')).toBe('Custom reason');
});
