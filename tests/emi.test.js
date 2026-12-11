// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateEmi, summarise, buildSchedule, groupByYear } = require('../emi.js');

const near = (actual, expected, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${expected}, got ${actual}`);

test('matches a known EMI: ₹1,00,000 at 10% for 12 months', () => {
  near(calculateEmi(100000, 10, 12), 8791.59);
});

test('matches a known EMI: ₹10,00,000 at 8.5% for 20 years', () => {
  near(calculateEmi(1000000, 8.5, 240), 8678.23);
});

test('0% interest splits the loan evenly', () => {
  assert.equal(calculateEmi(120000, 0, 12), 10000);
  assert.equal(summarise(120000, 0, 12).totalInterest, 0);
});

test('invalid input returns 0 instead of NaN or Infinity', () => {
  assert.equal(calculateEmi(0, 10, 12), 0);
  assert.equal(calculateEmi(100000, 10, 0), 0);
  assert.equal(calculateEmi(100000, -1, 12), 0);
  assert.equal(calculateEmi(NaN, 10, 12), 0);
});

test('schedule repays exactly the principal and ends at zero', () => {
  const rows = buildSchedule(500000, 10.5, 60);
  assert.equal(rows.length, 60);
  near(rows.reduce((s, r) => s + r.principal, 0), 500000, 1e-6);
  assert.equal(rows[rows.length - 1].balance, 0);
});

test('interest share falls over time', () => {
  const rows = buildSchedule(500000, 10.5, 60);
  assert.ok(rows[0].interest > rows[59].interest);
  assert.ok(rows[0].principal < rows[59].principal);
});

test('total interest equals the sum of interest in the schedule', () => {
  const { totalInterest } = summarise(2500000, 9, 180);
  const fromRows = buildSchedule(2500000, 9, 180).reduce((s, r) => s + r.interest, 0);
  near(totalInterest, fromRows, 0.01);
});

test('yearly view handles a part year at the end', () => {
  const years = groupByYear(buildSchedule(100000, 12, 18));
  assert.equal(years.length, 2);
  assert.equal(years[0].months, 12);
  assert.equal(years[1].months, 6);
  assert.equal(years[1].balance, 0);
});
