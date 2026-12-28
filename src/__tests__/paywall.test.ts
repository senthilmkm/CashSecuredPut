import {
  extractTrialInfo,
  formatAnnualMonthlyEquivalent,
  buildTrialTimeline,
  getGoalPaywallCopy,
  buildTeaserStrikes,
} from '../services/paywallUtils';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    passed++;
    console.log(`  [PASS] ${message}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${message}`);
  }
}

export function runPaywallTests() {
  console.log('\n--- Running Paywall & Trial Tests ---');

  const weekTrial = extractTrialInfo({ price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' }, 'eligible');
  assert(weekTrial.hasFreeTrial === true, '1-week $0 intro price is a free trial');
  assert(weekTrial.trialDays === 7, '1-week trial normalizes to 7 days');
  assert(weekTrial.trialLabel === '7-day', '1-week trial formats as 7-day');

  const dayTrial = extractTrialInfo({ price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY' }, 'unknown');
  assert(dayTrial.hasFreeTrial === true, '7-day $0 intro price with unknown status stays eligible');
  assert(dayTrial.trialDays === 7, '7-day intro price reports 7 days');

  const ineligible = extractTrialInfo({ price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY' }, 'ineligible');
  assert(ineligible.hasFreeTrial === false, 'Explicitly ineligible Apple ID disables free trial copy');
  assert(ineligible.trialDays === 0, 'Ineligible trial reports 0 days');

  const paidIntro = extractTrialInfo({ price: 1.99, periodNumberOfUnits: 1, periodUnit: 'MONTH' }, 'eligible');
  assert(paidIntro.hasFreeTrial === false, 'Paid introductory discount is not labeled a free trial');

  const noIntro = extractTrialInfo(null, 'eligible');
  assert(noIntro.hasFreeTrial === false, 'Missing introPrice disables free trial copy');

  assert(
    formatAnnualMonthlyEquivalent('$3.33', 39.99) === '$3.33',
    'Prefers StoreKit localized pricePerMonthString'
  );
  assert(
    formatAnnualMonthlyEquivalent(null, 47.88) === '$3.99',
    'Computes monthly equivalent when pricePerMonthString is absent'
  );
  assert(
    formatAnnualMonthlyEquivalent(undefined, undefined) === '$3.33',
    'Falls back cleanly to $3.33 default'
  );

  const timeline = buildTrialTimeline(7, '$39.99', 'year');
  assert(timeline.length === 3, 'Trial timeline has 3 steps');
  assert(timeline[0].dayLabel === 'Today', 'Step 1 starts Today');
  assert(timeline[0].title.includes('$0'), 'Step 1 highlights $0 due today');
  assert(timeline[1].dayLabel === 'Day 5', 'Step 2 reminds on Day 5 for a 7-day trial');
  assert(timeline[2].dayLabel === 'Day 7', 'Step 3 converts on Day 7');
  assert(timeline[2].subtitle.includes('$39.99/year'), 'Step 3 includes exact renewal price');

  const incomeCopy = getGoalPaywallCopy('monthly_income', 7, true);
  assert(incomeCopy.headline.includes('Monthly Put Income'), 'Monthly income goal personalizes headline');
  const discountCopy = getGoalPaywallCopy('buy_discount', 7, true);
  assert(discountCopy.headline.includes('Discount'), 'Buy discount goal personalizes headline');
  const wheelCopy = getGoalPaywallCopy('wheel_tracker', 7, true);
  assert(wheelCopy.headline.includes('Wheel'), 'Wheel goal personalizes headline');
  const defaultCopy = getGoalPaywallCopy(null, 7, false);
  assert(!defaultCopy.subtitle.includes('7 days free'), 'Default non-trial copy omits free trial promise');

  const teaser = buildTeaserStrikes(220);
  assert(teaser.length === 3, 'Teaser generates 3 strike rows');
  assert(teaser[0].isPreview === true, 'First teaser strike is visible preview');
  assert(teaser[1].isPreview === false && teaser[2].isPreview === false, 'Lower teaser strikes are blurred');
  assert(teaser[0].strike < 220 && teaser[1].strike < teaser[0].strike, 'Teaser strikes step down OTM');

  console.log(`\nPaywall Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    throw new Error(`Paywall test suite failed with ${failed} failures.`);
  }
}
