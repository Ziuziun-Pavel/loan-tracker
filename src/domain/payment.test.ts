import assert from 'node:assert/strict';

import { assessPayment, projectLevelPayment } from './payment.ts';
import type { LoanTerms } from './types.ts';

const apartment: LoanTerms = {
  principal: 111161.7,
  annualRatePercent: 15.4,
  termMonths: 94,
  startDate: '2026-11-29',
  paymentDay: 31,
  paymentKind: 'annuity',
  earlyRepayments: [],
  firstInstallment: '2026-11-30',
};

const floor = projectLevelPayment(111161.7, 15.4, 1408.14, '2026-11-30', 31);
assert.equal(floor.covers, false);
assert.ok(floor.firstInterest > 1408.14);

const steady = projectLevelPayment(111161.7, 15.4, 2000, '2026-11-30', 31);
assert.equal(steady.covers, true);
assert.ok(steady.months > 80 && steady.months < 130);
assert.equal(steady.payoffDate?.slice(0, 3), '203');

const story = assessPayment(apartment, 1408.14, 2000, '2026-11-29');
assert.ok(story);
assert.equal(story.dueDate, '2026-11-30');
assert.ok(story.extra > 500);
assert.equal(story.aboveSchedule, 0);
assert.equal(story.monthsSaved, null);
assert.equal(story.after.payoffDate, story.plan.payoffDate);

const above = assessPayment(apartment, story.scheduled, story.scheduled + 500, '2026-11-29');
assert.ok(above);
assert.ok(above.aboveSchedule > 499 && above.aboveSchedule < 501);
assert.ok(above.monthsSaved != null && above.monthsSaved > 0);
assert.ok(above.moneySaved != null && above.moneySaved > 0);
assert.ok(above.after.monthsLeft <= above.plan.monthsLeft);
assert.ok(above.after.overpayment < above.plan.overpayment);

const kitchen: LoanTerms = {
  principal: 8943.37,
  annualRatePercent: 4,
  termMonths: 25,
  startDate: '2026-11-29',
  paymentDay: 31,
  paymentKind: 'differentiated',
  earlyRepayments: [],
  firstInstallment: '2026-11-30',
};
const kitchenStory = assessPayment(kitchen, 387.54, 500, '2026-11-29');
assert.ok(kitchenStory);
assert.ok(kitchenStory.extra > 100);
assert.equal(kitchenStory.kept.covers, true);
assert.ok(kitchenStory.kept.months < 25);

console.log('payment tests passed');
