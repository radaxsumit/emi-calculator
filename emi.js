/**
 * EMI maths, kept free of any DOM code so it can be tested on its own.
 *
 * EMI = P × r × (1 + r)^n / ((1 + r)^n − 1)
 *   P = principal (loan amount)
 *   r = monthly interest rate = annual rate ÷ 12 ÷ 100
 *   n = number of monthly instalments
 *
 * Works in the browser (window.EMI) and in Node (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.EMI = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Monthly instalment for a reducing-balance loan. Returns 0 for invalid input. */
  function calculateEmi(principal, annualRate, months) {
    if (!(principal > 0) || !(months > 0) || !(annualRate >= 0)) return 0;
    const r = annualRate / 12 / 100;
    if (r === 0) return principal / months; // 0% loans: split the principal evenly
    const growth = Math.pow(1 + r, months);
    return (principal * r * growth) / (growth - 1);
  }

  /** Totals for the whole loan. */
  function summarise(principal, annualRate, months) {
    const emi = calculateEmi(principal, annualRate, months);
    const totalPayment = emi * months;
    return {
      emi,
      totalPayment,
      totalInterest: Math.max(0, totalPayment - principal),
    };
  }

  /**
   * Month-by-month amortisation schedule.
   * Each row: { month, emi, principal, interest, balance }.
   * The last row clears any floating-point leftover so the balance ends at exactly 0.
   */
  function buildSchedule(principal, annualRate, months) {
    const emi = calculateEmi(principal, annualRate, months);
    if (!emi) return [];
    const r = annualRate / 12 / 100;
    const rows = [];
    let balance = principal;

    for (let month = 1; month <= months; month++) {
      const interest = balance * r;
      let principalPart = emi - interest;
      if (month === months) principalPart = balance;
      balance -= principalPart;
      if (Math.abs(balance) < 1e-6) balance = 0;
      rows.push({
        month,
        emi: principalPart + interest,
        principal: principalPart,
        interest,
        balance,
      });
    }
    return rows;
  }

  /** Rolls a monthly schedule up into 12-month blocks. */
  function groupByYear(rows) {
    const years = [];
    for (let i = 0; i < rows.length; i += 12) {
      const chunk = rows.slice(i, i + 12);
      const sum = (key) => chunk.reduce((total, row) => total + row[key], 0);
      years.push({
        year: i / 12 + 1,
        months: chunk.length,
        principal: sum('principal'),
        interest: sum('interest'),
        paid: sum('emi'),
        balance: chunk[chunk.length - 1].balance,
      });
    }
    return years;
  }

  return { calculateEmi, summarise, buildSchedule, groupByYear };
});
