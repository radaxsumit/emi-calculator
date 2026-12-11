(function () {
  'use strict';

  const { calculateEmi, summarise, buildSchedule, groupByYear } = window.EMI;

  /* ---------- Limits, defaults, state ---------- */
  const LIMITS = {
    amount: { min: 10000, max: 50000000 }, // ₹10 thousand to ₹5 crore
    rate: { min: 0, max: 30 },
    years: { min: 1, max: 30 },
    months: { min: 1, max: 360 },
  };

  const DEFAULTS = { amount: 500000, rate: 10.5, months: 60, unit: 'years' };

  const state = { ...DEFAULTS, view: 'yearly' };

  /* ---------- Elements ---------- */
  const $ = (id) => document.getElementById(id);
  const el = {
    amount: $('amount'),
    amountRange: $('amount-range'),
    amountWords: $('amount-words'),
    rate: $('rate'),
    rateRange: $('rate-range'),
    tenure: $('tenure'),
    tenureRange: $('tenure-range'),
    tenureSuffix: $('tenure-suffix'),
    tenureMin: $('tenure-min'),
    tenureMax: $('tenure-max'),
    unitButtons: document.querySelectorAll('[data-unit]'),
    chips: document.querySelectorAll('.chip'),
    emiValue: $('emi-value'),
    resultSentence: $('result-sentence'),
    totalPrincipal: $('total-principal'),
    totalInterest: $('total-interest'),
    totalPayment: $('total-payment'),
    strip: $('strip'),
    splitCaption: $('split-caption'),
    tip: $('tip'),
    copyLink: $('copy-link'),
    reset: $('reset'),
    actionStatus: $('action-status'),
    liveSummary: $('live-summary'),
    viewButtons: document.querySelectorAll('[data-view]'),
    periodHead: $('period-head'),
    scheduleBody: $('schedule-body'),
    downloadCsv: $('download-csv'),
    result: $('result'),
    mobileBar: $('mobile-bar'),
    mobileEmi: $('mobile-emi'),
    fP: $('f-p'),
    fR: $('f-r'),
    fN: $('f-n'),
    fEmi: $('f-emi'),
  };

  /* ---------- Formatting (Indian style: ₹5,00,000) ---------- */
  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const plain = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

  const money = (x) => inr.format(Math.round(x) || 0);
  const trimDecimals = (x, digits = 2) => String(Number(x.toFixed(digits)));

  /** 2500000 → "₹25 lakh", 15000000 → "₹1.5 crore" */
  function inWords(x) {
    if (x >= 1e7) return `₹${trimDecimals(x / 1e7)} crore`;
    if (x >= 1e5) return `₹${trimDecimals(x / 1e5)} lakh`;
    if (x >= 1e3) return `₹${trimDecimals(x / 1e3)} thousand`;
    return money(x);
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /** 66 → "5 years and 6 months" */
  function durationText(months) {
    const years = Math.floor(months / 12);
    const rest = months % 12;
    const parts = [];
    if (years) parts.push(plural(years, 'year'));
    if (rest) parts.push(plural(rest, 'month'));
    return parts.join(' and ');
  }

  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

  /** Keeps only digits and the decimal point, so "5,00,000" and "₹ 5 00 000" both work. */
  function parseNumber(text) {
    const cleaned = String(text).replace(/[^0-9.]/g, '');
    return cleaned === '' ? NaN : Number(cleaned);
  }

  /* ---------- Loan amount slider uses a log scale ----------
     A straight-line slider from ₹10 thousand to ₹5 crore would leave all small
     loans squeezed into the first pixel. A log scale gives each size range room. */
  const LOG_MIN = Math.log(LIMITS.amount.min);
  const LOG_SPAN = Math.log(LIMITS.amount.max) - LOG_MIN;

  function niceRound(x) {
    const step = x < 1e5 ? 1000 : x < 1e6 ? 5000 : x < 1e7 ? 50000 : 500000;
    return clamp(Math.round(x / step) * step, LIMITS.amount.min, LIMITS.amount.max);
  }
  const sliderToAmount = (v) => niceRound(Math.exp(LOG_MIN + (v / 1000) * LOG_SPAN));
  const amountToSlider = (a) => Math.round(((Math.log(a) - LOG_MIN) / LOG_SPAN) * 1000);

  /* ---------- Validation ---------- */
  function tenureLimits() {
    return state.unit === 'years' ? LIMITS.years : LIMITS.months;
  }

  /** Returns an error message, or '' if the value is fine. */
  function checkValue(field, value) {
    if (field === 'amount') {
      if (Number.isNaN(value)) return 'Enter the loan amount in rupees, for example 5,00,000.';
      if (value < LIMITS.amount.min || value > LIMITS.amount.max) {
        return `Enter an amount between ${money(LIMITS.amount.min)} and ${money(LIMITS.amount.max)}.`;
      }
    }
    if (field === 'rate') {
      if (Number.isNaN(value)) return 'Enter the yearly interest rate, for example 10.5.';
      if (value < LIMITS.rate.min || value > LIMITS.rate.max) {
        return `Enter a rate between ${LIMITS.rate.min}% and ${LIMITS.rate.max}%.`;
      }
    }
    if (field === 'tenure') {
      const { min, max } = tenureLimits();
      if (Number.isNaN(value) || !Number.isInteger(value)) return `Enter a whole number of ${state.unit}.`;
      if (value < min || value > max) return `Enter between ${min} and ${max} ${state.unit}.`;
    }
    return '';
  }

  function showError(field, message) {
    const fieldEl = $(`field-${field}`);
    const errorEl = $(`${field}-error`);
    const input = el[field];
    fieldEl.classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    errorEl.textContent = message;
    errorEl.hidden = !message;
  }

  function clearErrors() {
    ['amount', 'rate', 'tenure'].forEach((f) => showError(f, ''));
  }

  /* ---------- Writing state back into the inputs ---------- */
  function setFill(range) {
    const min = Number(range.min);
    const max = Number(range.max);
    const pct = ((Number(range.value) - min) / (max - min)) * 100;
    range.style.setProperty('--fill', `${pct}%`);
  }

  function tenureInUnit() {
    return state.unit === 'years' ? state.months / 12 : state.months;
  }

  /** Puts the current state into every input, except the one the person is typing in. */
  function syncInputs(skip) {
    if (skip !== 'amount') el.amount.value = plain.format(state.amount);
    el.amountRange.value = amountToSlider(state.amount);
    el.amountRange.setAttribute('aria-valuetext', inWords(state.amount));
    el.amountWords.textContent = `That's ${inWords(state.amount)}.`;

    if (skip !== 'rate') el.rate.value = trimDecimals(state.rate);
    el.rateRange.value = state.rate;
    el.rateRange.setAttribute('aria-valuetext', `${trimDecimals(state.rate)}% a year`);

    const { min, max } = tenureLimits();
    el.tenureRange.min = min;
    el.tenureRange.max = max;
    if (skip !== 'tenure') el.tenure.value = tenureInUnit();
    el.tenureRange.value = tenureInUnit();
    el.tenureRange.setAttribute('aria-valuetext', durationText(state.months));
    el.tenureSuffix.textContent = state.unit;
    el.tenureMin.textContent = state.unit === 'years' ? '1 year' : '1 month';
    el.tenureMax.textContent = state.unit === 'years' ? '30 years' : '360 months';
    el.unitButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === state.unit)));

    [el.amountRange, el.rateRange, el.tenureRange].forEach(setFill);
  }

  /* ---------- Result panel ---------- */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let shownEmi = null;
  let frame = 0;

  /** Short count from the old EMI to the new one, so the change is easy to notice. */
  function showEmi(target) {
    cancelAnimationFrame(frame);
    if (reduceMotion.matches || shownEmi === null) {
      shownEmi = target;
      el.emiValue.textContent = money(target);
      return;
    }
    const from = shownEmi;
    const start = performance.now();
    const duration = 260;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      shownEmi = from + (target - from) * eased;
      el.emiValue.textContent = money(shownEmi);
      if (t < 1) frame = requestAnimationFrame(tick);
      else shownEmi = target;
    };
    frame = requestAnimationFrame(tick);
  }

  // 100 squares, one for every ₹1 of each ₹100 repaid.
  const squares = Array.from({ length: 100 }, () => {
    const s = document.createElement('span');
    el.strip.appendChild(s);
    return s;
  });

  function tipText(emi, totalInterest) {
    const { amount, rate, months } = state;
    if (rate === 0) {
      return 'At 0% interest you only pay back what you borrow, so tenure changes the EMI but not the total.';
    }
    if (months > 12) {
      const shorter = months - 12;
      const s = summarise(amount, rate, shorter);
      return `Repaying in ${durationText(shorter)} instead of ${durationText(months)} would raise your EMI by ${money(s.emi - emi)}, but save you ${money(totalInterest - s.totalInterest)} in interest.`;
    }
    const longer = months + 12;
    const l = summarise(amount, rate, longer);
    return `Stretching the loan to ${durationText(longer)} would lower your EMI to ${money(l.emi)}, but you'd pay ${money(l.totalInterest - totalInterest)} more in interest.`;
  }

  let liveTimer = 0;

  function renderResult() {
    const { amount, rate, months } = state;
    const { emi, totalPayment, totalInterest } = summarise(amount, rate, months);

    showEmi(emi);
    el.mobileEmi.textContent = money(emi);
    el.resultSentence.textContent = `You'll pay this every month for ${durationText(months)}. That's ${plural(months, 'payment')} in total.`;
    el.totalPrincipal.textContent = money(amount);
    el.totalInterest.textContent = money(totalInterest);
    el.totalPayment.textContent = money(totalPayment);

    const principalShare = totalPayment > 0 ? Math.round((amount / totalPayment) * 100) : 100;
    const interestShare = 100 - principalShare;
    squares.forEach((s, i) => s.classList.toggle('is-principal', i < principalShare));
    el.splitCaption.innerHTML = interestShare === 0
      ? 'With 0% interest, every rupee you pay goes towards the loan.'
      : `Out of every ₹100 you repay, <strong class="p">₹${principalShare}</strong> pays back the loan and <strong class="i">₹${interestShare}</strong> is interest.`;

    el.tip.textContent = tipText(emi, totalInterest);

    // Formula section, with the person's own numbers
    el.fP.textContent = money(amount);
    el.fR.textContent = rate === 0
      ? '0, so the EMI is simply P ÷ n'
      : `${trimDecimals(rate)} ÷ 12 ÷ 100 = ${trimDecimals(rate / 1200, 6)}`;
    el.fN.textContent = `${months} (${durationText(months)})`;
    el.fEmi.textContent = money(emi);

    // Screen readers get one calm update once the person stops dragging.
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      el.liveSummary.textContent = `EMI ${money(emi)} a month. Total interest ${money(totalInterest)}. Total repayment ${money(totalPayment)}.`;
    }, 700);
  }

  /* ---------- Repayment schedule ---------- */
  function barHtml(principal, interest) {
    const total = principal + interest || 1;
    const p = (principal / total) * 100;
    return `<div class="bar" role="img" aria-label="${Math.round(p)}% loan, ${100 - Math.round(p)}% interest"><i class="p" style="width:${p}%"></i><i class="i" style="width:${100 - p}%"></i></div>`;
  }

  function renderSchedule() {
    const rows = buildSchedule(state.amount, state.rate, state.months);
    let html = '';

    if (state.view === 'yearly') {
      el.periodHead.textContent = 'Year';
      groupByYear(rows).forEach((y) => {
        const label = y.months === 12 ? `Year ${y.year}` : `Year ${y.year} (${plural(y.months, 'month')})`;
        html += `<tr><td>${label}</td><td>${money(y.principal)}</td><td>${money(y.interest)}</td><td>${money(y.paid)}</td><td>${money(y.balance)}</td><td class="bar-col">${barHtml(y.principal, y.interest)}</td></tr>`;
      });
    } else {
      el.periodHead.textContent = 'Month';
      rows.forEach((r) => {
        html += `<tr><td>Month ${r.month}</td><td>${money(r.principal)}</td><td>${money(r.interest)}</td><td>${money(r.emi)}</td><td>${money(r.balance)}</td><td class="bar-col">${barHtml(r.principal, r.interest)}</td></tr>`;
      });
    }
    el.scheduleBody.innerHTML = html;
  }

  /* ---------- Shareable URL ---------- */
  function shareUrl() {
    const params = new URLSearchParams({
      amount: String(state.amount),
      rate: trimDecimals(state.rate),
      months: String(state.months),
    });
    return `${location.origin === 'null' ? '' : location.origin}${location.pathname}?${params}`;
  }

  let urlTimer = 0;
  function syncUrl() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(() => {
      try { history.replaceState(null, '', shareUrl()); } catch (_) { /* file:// in some browsers */ }
    }, 300);
  }

  function readUrl() {
    const params = new URLSearchParams(location.search);
    const amount = parseNumber(params.get('amount') ?? '');
    const rate = parseNumber(params.get('rate') ?? '');
    const months = parseNumber(params.get('months') ?? '');
    if (!checkValue('amount', amount)) state.amount = amount;
    if (!Number.isNaN(rate) && rate >= LIMITS.rate.min && rate <= LIMITS.rate.max) state.rate = rate;
    if (Number.isInteger(months) && months >= LIMITS.months.min && months <= LIMITS.months.max) {
      state.months = months;
      state.unit = months % 12 === 0 ? 'years' : 'months';
    }
  }

  /* ---------- Update loop ---------- */
  let scheduleFrame = 0;
  function update(skipInput) {
    syncInputs(skipInput);
    renderResult();
    cancelAnimationFrame(scheduleFrame);
    scheduleFrame = requestAnimationFrame(renderSchedule);
    syncUrl();
  }

  function clearPreset() {
    el.chips.forEach((c) => c.setAttribute('aria-pressed', 'false'));
  }

  /* ---------- Typed inputs ---------- */
  function readTyped(field) {
    return parseNumber(el[field].value);
  }

  function applyValue(field, value) {
    if (field === 'amount') state.amount = value;
    if (field === 'rate') state.rate = value;
    if (field === 'tenure') state.months = state.unit === 'years' ? value * 12 : value;
  }

  function limitsFor(field) {
    if (field === 'tenure') return tenureLimits();
    return LIMITS[field];
  }

  ['amount', 'rate', 'tenure'].forEach((field) => {
    const input = el[field];

    // While typing: update live when valid, explain when not.
    input.addEventListener('input', () => {
      const value = readTyped(field);
      const message = checkValue(field, value);
      showError(field, message);
      if (!message) {
        applyValue(field, value);
        clearPreset();
        update(field);
      }
    });

    // When leaving the box: pull out-of-range numbers back into range, restore blanks.
    input.addEventListener('blur', () => {
      const value = readTyped(field);
      if (checkValue(field, value)) {
        if (!Number.isNaN(value)) {
          const { min, max } = limitsFor(field);
          const fixed = field === 'tenure' ? Math.round(clamp(value, min, max)) : clamp(value, min, max);
          applyValue(field, fixed);
          clearPreset();
        }
        showError(field, '');
      }
      update();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
    });
  });

  /* ---------- Sliders ---------- */
  el.amountRange.addEventListener('input', () => {
    state.amount = sliderToAmount(Number(el.amountRange.value));
    showError('amount', '');
    clearPreset();
    update();
  });

  el.rateRange.addEventListener('input', () => {
    state.rate = Number(el.rateRange.value);
    showError('rate', '');
    clearPreset();
    update();
  });

  el.tenureRange.addEventListener('input', () => {
    applyValue('tenure', Number(el.tenureRange.value));
    showError('tenure', '');
    clearPreset();
    update();
  });

  /* ---------- Years / months toggle ---------- */
  el.unitButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const unit = button.dataset.unit;
      if (unit === state.unit) return;
      state.unit = unit;
      if (unit === 'years') {
        // Round to the nearest whole year so the years box stays a whole number.
        state.months = clamp(Math.round(state.months / 12), LIMITS.years.min, LIMITS.years.max) * 12;
      }
      showError('tenure', '');
      update();
    });
  });

  /* ---------- Typical-loan presets ---------- */
  el.chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.amount = Number(chip.dataset.amount);
      state.rate = Number(chip.dataset.rate);
      state.months = Number(chip.dataset.years) * 12;
      state.unit = 'years';
      clearErrors();
      clearPreset();
      chip.setAttribute('aria-pressed', 'true');
      update();
    });
  });

  /* ---------- Actions ---------- */
  let statusTimer = 0;
  function flashStatus(text) {
    el.actionStatus.textContent = text;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { el.actionStatus.textContent = ''; }, 3000);
  }

  el.copyLink.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      flashStatus('Link copied. Anyone who opens it sees these same numbers.');
    } catch (_) {
      flashStatus("Couldn't copy automatically. Copy the link from your address bar instead.");
    }
  });

  el.reset.addEventListener('click', () => {
    Object.assign(state, DEFAULTS);
    clearErrors();
    clearPreset();
    update();
    flashStatus('Back to the starting example.');
  });

  el.viewButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.view = button.dataset.view;
      el.viewButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      renderSchedule();
    });
  });

  el.downloadCsv.addEventListener('click', () => {
    const rows = buildSchedule(state.amount, state.rate, state.months);
    const lines = ['Month,EMI,Principal,Interest,Balance'];
    rows.forEach((r) => {
      lines.push([r.month, r.emi.toFixed(2), r.principal.toFixed(2), r.interest.toFixed(2), r.balance.toFixed(2)].join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `emi-schedule-${state.amount}-${trimDecimals(state.rate)}pc-${state.months}m.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  /* ---------- Mobile: keep the EMI in view while editing ---------- */
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      // Show the bar only while the result panel is still below the screen.
      const show = !entry.isIntersecting && entry.boundingClientRect.top > 0;
      el.mobileBar.classList.toggle('is-visible', show);
    });
    observer.observe(el.result);
  }

  /* ---------- Coming soon: draw the roadmap when it scrolls into view ---------- */
  const road = document.getElementById('road');
  if (road && 'IntersectionObserver' in window) {
    road.classList.add('will-animate');
    const roadObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        road.classList.add('is-visible');
        roadObserver.disconnect();
      }
    }, { threshold: 0.3 });
    roadObserver.observe(road);
  }

  /* ---------- Start ---------- */
  readUrl();
  update();
})();
