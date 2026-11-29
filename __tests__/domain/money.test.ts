import { toPaise, fromPaise, formatINR, formatINRCompact, multiplyPaise, sumPaise, addPaise } from '../../src/domain/money';

describe('money helpers', () => {
  test('toPaise converts rupees to paise accurately', () => {
    expect(toPaise(12.50)).toBe(1250);
    expect(toPaise(1)).toBe(100);
    expect(toPaise(0.01)).toBe(1);
    expect(toPaise(99.99)).toBe(9999);
  });

  test('fromPaise converts paise to rupees', () => {
    expect(fromPaise(1250)).toBe(12.5);
    expect(fromPaise(100)).toBe(1);
    expect(fromPaise(1)).toBe(0.01);
  });

  test('multiplyPaise rounds correctly without float bugs', () => {
    expect(multiplyPaise(6000, 1.5)).toBe(9000);   // 60 * 1.5 = 90
    expect(multiplyPaise(6500, 1.5)).toBe(9750);   // 65 * 1.5 = 97.50
    expect(multiplyPaise(100, 2.5)).toBe(250);
    expect(multiplyPaise(7000, 0.1)).toBe(700);
  });

  test('sumPaise adds correctly', () => {
    expect(sumPaise([100, 200, 300])).toBe(600);
    expect(sumPaise([])).toBe(0);
    expect(sumPaise([0])).toBe(0);
  });

  test('addPaise adds two values', () => {
    expect(addPaise(100, 200)).toBe(300);
    expect(addPaise(-100, 100)).toBe(0);
  });

  test('formatINR formats currency strings properly', () => {
    expect(formatINR(100)).toBe('Rs 1.00');
    expect(formatINR(150000)).toBe('Rs 1,500.00');
    expect(formatINR(0)).toBe('Rs 0.00');
    expect(formatINR(-500)).toBe('-Rs 5.00');
  });

  test('formatINRCompact formats compact numbers', () => {
    expect(formatINRCompact(150000)).toBe('Rs 1.5k');
    expect(formatINRCompact(15000000)).toBe('Rs 1.5L');
    expect(formatINRCompact(5000)).toBe('Rs 50');
  });
});
