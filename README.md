<div align="center">

# ₹ EMI Calculator

**Know your monthly loan payment before you borrow.**

A one-page EMI calculator built for first-time borrowers. Enter the loan amount, interest rate and tenure to see your monthly EMI, the total interest, and how each payment splits between the loan and interest.

[**Live demo**](https://radaxsumit.github.io/emi-calculator/) &nbsp;|&nbsp; [How it works](#how-the-emi-is-calculated) &nbsp;|&nbsp; [Run it locally](#run-it-locally)

![HTML](https://img.shields.io/badge/HTML-semantic-14213D?style=flat-square)
![CSS](https://img.shields.io/badge/CSS-responsive-2448A8?style=flat-square)
![JavaScript](https://img.shields.io/badge/JavaScript-no_framework-1E8A63?style=flat-square)
![Dependencies](https://img.shields.io/badge/dependencies-0-C98216?style=flat-square)

</div>

<table>
  <tr>
    <td width="68%"><img src="docs/desktop.png" alt="Desktop view: loan inputs on the left, monthly EMI of ₹10,747 and a 100-square principal vs interest grid on the right"></td>
    <td width="32%"><img src="docs/mobile.png" alt="Mobile view: inputs stacked above the EMI result"></td>
  </tr>
</table>

---

## What it does

| You enter | You get |
| --- | --- |
| **Loan amount**: type it or drag the slider (₹10 thousand to ₹5 crore) | **Monthly EMI**, updated as you type |
| **Interest rate**: yearly %, as your lender quotes it (0–30%) | **Total interest** and **total amount repaid** |
| **Tenure**: in years or months (up to 30 years) | **Where your money goes**: "out of every ₹100 you repay, ₹78 pays back the loan and ₹22 is interest" |
| Or pick a **typical loan** (home, car, personal, two-wheeler) | A **repayment schedule**, year by year or month by month, downloadable as CSV |

### Features

- **Live results.** No "Calculate" button. The EMI changes as you type or drag, with a short count so you notice the change.
- **Slider and typing together.** Drag for a quick idea, type for the exact figure.
- **Indian number format.** `₹5,00,000`, not `₹500,000`, and the amount in words ("That's ₹5 lakh").
- **Plain-language help** under every input, written for someone who has never taken a loan.
- **Tenure trade-off tip.** For example: *"Repaying in 4 years instead of 5 would raise your EMI by ₹2,055, but save you ₹30,336 in interest."*
- **The formula with your own numbers.** The "How the EMI is worked out" section fills in P, r and n from your inputs.
- **Shareable link.** The URL keeps your numbers (`?amount=500000&rate=10.5&months=60`), and *Copy link* sends them to someone else.
- **Friendly validation.** Out-of-range values show what's allowed. Leaving the box pulls the value back into range, and blank or invalid entries go back to the last good value.
- **Responsive.** Two columns on desktop, stacked on mobile, with a sticky EMI bar on phones so the result stays in view while you edit.
- **Accessible.** Labelled inputs, keyboard support, visible focus, slider values read out in words, one calm screen-reader update after you stop dragging, and reduced-motion support.

---

## How the EMI is calculated

EMI (Equated Monthly Instalment) is the fixed amount you pay every month. It uses the standard **reducing-balance** formula that banks use:

```
EMI = P × r × (1 + r)ⁿ / ((1 + r)ⁿ − 1)
```

| Symbol | Meaning | Example |
| :---: | --- | --- |
| **P** | Loan amount (principal) | ₹5,00,000 |
| **r** | Monthly interest rate = yearly rate ÷ 12 ÷ 100 | 10.5 ÷ 12 ÷ 100 = 0.00875 |
| **n** | Number of monthly payments | 5 years = 60 |
| | **EMI** | **₹10,747** |

**Why the interest share falls over time:** each month's interest is charged on the balance still owed. Early on the balance is high, so most of the EMI is interest. As the balance falls, more of each EMI repays the loan. The schedule's "Loan vs interest" bars show this happening.

**Edge cases handled**

- **0% interest:** the formula divides by zero, so the EMI is simply `P ÷ n`.
- **Last instalment:** it clears any leftover from rounding, so the balance ends at exactly ₹0.
- **Invalid input:** the maths returns `0`, never `NaN` or `Infinity`.

---

## Design decisions

The task was a simple calculator. The aim was that **someone who has never borrowed can use it without help**.

| Decision | Why |
| --- | --- |
| The calculator is the first thing on the page | People come to get a number. There's no marketing section to scroll past. |
| A grid of 100 squares instead of a pie chart | "₹22 of every ₹100 is interest" is easier to grasp than a pie slice, and it fits the money theme. |
| Green for loan, amber for interest, used everywhere | The same two colours in the result panel, legend and schedule bars, so they only need to be learned once. |
| Log-scale amount slider | On a straight slider from ₹10K to ₹5Cr, every bike or phone loan would sit in the first few pixels. On a log scale, ₹50K and ₹50L are both easy to land on. |
| Typical-loan presets | Beginners often don't know a realistic rate. One tap gives a sensible starting point, with a note that real rates depend on credit score. |
| Words before numbers | "That's ₹5 lakh", "5 years and 6 months", "60 payments in total": people check numbers by reading them as words. |
| Tenure trade-off tip | The most common decision a borrower faces is a lower EMI or less total interest. The tip shows both sides in rupees. |
| No framework, no build step | It's a single page. Plain HTML, CSS and JS load fast, run anywhere, and the code is easy to review. |

**Type:** Bricolage Grotesque for headings and figures, Figtree for body text.
**Colours:** ink `#14213D`, brand blue `#2448A8`, loan green `#1E8A63`, interest amber `#C98216`.

---

## Run it locally

No install needed. Any static file server works:

```bash
git clone https://github.com/radaxsumit/emi-calculator.git
cd emi-calculator

# pick one
python -m http.server 5173      # then open http://localhost:5173
npx serve .                     # or this, if you have Node
```

> You can also double-click `index.html`. Everything works except the shareable URL, which some browsers block for `file://` pages.

### Run the tests

The EMI maths lives in `emi.js` with no browser code, so Node can test it directly (Node 18+):

```bash
npm test
```

The 8 tests check known EMI values against bank calculators, the 0% case, invalid input, that the schedule repays exactly the principal and ends at ₹0, that the interest share falls over time, and the yearly roll-up for part years.

---

## Project structure

```
emi-calculator/
├── index.html          # Page structure and copy
├── styles.css          # Design tokens, layout, responsive rules
├── emi.js              # Pure EMI maths: calculateEmi, summarise, buildSchedule, groupByYear
├── script.js           # UI: inputs, validation, rendering, schedule, sharing
├── tests/
│   └── emi.test.js     # Node test runner tests for emi.js
├── docs/               # README screenshots
└── package.json        # npm test / npm start
```

---

## Assumptions and limits

- Uses the **reducing-balance** method, like most Indian banks. A "flat rate" loan costs more than its quoted rate suggests.
- Processing fees, GST on charges, insurance and prepayments are not included.
- Results are estimates for planning. The lender's final EMI may differ slightly because of rounding.

## Ideas for next steps

- Prepayment planner: see how a one-off or yearly extra payment shortens the loan.
- Affordability check: enter take-home pay to see if the EMI fits within about 40–50% of income.
- Compare two loan offers side by side.
- Hindi and other regional-language versions.

