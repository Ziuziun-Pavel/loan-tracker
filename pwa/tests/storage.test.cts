import assert from 'node:assert/strict';
import { buildSchedule, confirmBalance } from '../../src/domain/schedule';
import { starterLoans } from '../src/seed';
import { loadStoredLoans, STORAGE_KEY } from '../src/storage';

const data = new Map<string, string>();
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => { data.set(key, value); },
} as Storage;
const [kitchen] = starterLoans();
const oldPayment = { id: 'monthly-2026-11-15', date: '2026-11-15', required: 200, paid: 200 };
const loan = {
  ...kitchen, id: 'custom', name: 'Проверка', principal: 1000, annualRatePercent: 0, termMonths: 2,
  startDate: '2026-11-01', firstInstallment: '2026-11-15', paymentDay: 15, payments: [oldPayment],
};
const oldRaw = JSON.stringify([loan]);
data.set('loans.v9', oldRaw);
data.set('loans.v10', JSON.stringify(starterLoans()));
assert.deepEqual(loadStoredLoans(storage), [loan]);
assert.deepEqual(loadStoredLoans(storage), [loan]);
assert.equal(data.get('loans.v9'), oldRaw);

data.delete(STORAGE_KEY);
const newer = { ...loan, name: 'После обновления', payments: [{ ...oldPayment, id: 'monthly-2026-12-15', date: '2026-12-15' }] };
data.set('loans.v10', JSON.stringify([newer]));
const combined = loadStoredLoans(storage);
assert.deepEqual(combined[0].payments, [...loan.payments, ...newer.payments]);
assert.equal(combined[0].name, newer.name);
assert.deepEqual(loadStoredLoans(storage), combined);
data.set(STORAGE_KEY, '[]');
assert.deepEqual(loadStoredLoans(storage), []);
data.delete(STORAGE_KEY);
data.set('loans.v10', '[]');
assert.deepEqual(loadStoredLoans(storage), []);

data.delete(STORAGE_KEY);
data.set('loans.v10', JSON.stringify(starterLoans()));
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
const { recordPayment, deletePayment } = require('../src/store') as typeof import('../src/store');
assert.equal(buildSchedule(loadStoredLoans(storage)[0], '2026-11-16').balance, 800);
recordPayment(loan.id, { date: '2026-12-15', paid: 350, required: 350 }, '2026-12-10');
recordPayment(loan.id, { date: '2026-12-15', paid: 400, required: 350 }, '2026-12-11');
const saved = loadStoredLoans(storage)[0];
assert.equal(saved.payments?.length, 2);
assert.equal(saved.payments?.[1].paidOn, '2026-12-10');
assert.equal(buildSchedule(saved, '2026-12-10').balance, 400);
deletePayment(loan.id, 'monthly-2026-12-15');
assert.deepEqual(loadStoredLoans(storage)[0].payments, [oldPayment]);
assert.equal(buildSchedule(loadStoredLoans(storage)[0], '2026-12-10').balance, 800);
console.log('storage migration and payment persistence tests passed');

const { replaceLoans, updateLoan } = require('../src/store') as typeof import('../src/store');
const day = '2026-11-30';
replaceLoans(starterLoans());
recordPayment(kitchen.id, { date: day, required: 334.43, paid: 334.43 }, day);
const paidKitchen = loadStoredLoans(storage)[0];
assert.equal(buildSchedule(paidKitchen, day).balance, 8638.75);
const corrected = { ...paidKitchen, balanceCorrections: confirmBalance(paidKitchen, 8500, day) };
updateLoan(corrected);
assert.equal(buildSchedule(loadStoredLoans(storage)[0], day).balance, 8500);
assert.deepEqual(loadStoredLoans(storage)[0].payments, paidKitchen.payments);
recordPayment(kitchen.id, { date: '2026-12-31', required: 334.43, paid: 400 }, day);
const second = loadStoredLoans(storage)[0];
assert.equal(buildSchedule(second, day).balance, 8128.33);
assert.equal(buildSchedule(second, '2026-12-01').balance, 8128.33);
const closed = { ...second, balanceCorrections: confirmBalance(second, 0, day) };
assert.equal(buildSchedule(closed, day).closed, true);
assert.equal(buildSchedule(closed, day).nextPayment, null);
const reopened = { ...closed, balanceCorrections: confirmBalance(closed, 80, day) };
assert.equal(buildSchedule(reopened, day).balance, 80);
console.log('kitchen payment and bank balance corrections passed');
