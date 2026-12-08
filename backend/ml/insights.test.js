import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SIGN_NAMES,
  describeSign,
  topReasons,
  learnedChanges,
  nextStep,
  petInsight,
} from './insights.js';
const ZEROS = new Array(10).fill(0);

// ---------- SIGN_NAMES ----------

test('SIGN_NAMES has one name for each of the 10 features', () => {
  assert.equal(SIGN_NAMES.length, 10);
  assert.equal(SIGN_NAMES[0], 'changes in food');
  assert.equal(SIGN_NAMES[9], 'low-food days in a row');
});

// ---------- describeSign ----------

test('describeSign: food below and above normal', () => {
  assert.equal(describeSign(0, -0.4), 'ate 40% less than normal');
  assert.equal(describeSign(0, 0.25), 'ate 25% more than normal');
});

test('describeSign: water, exercise, and weight', () => {
  assert.equal(describeSign(1, -0.3), 'drank 30% less than normal');
  assert.equal(describeSign(2, -0.5), 'got 50% less exercise than normal');
  assert.equal(describeSign(3, -0.1), 'weight is 10% lower than normal');
  assert.equal(describeSign(3, 0.05), 'weight is 5% higher than normal');
});

test('describeSign: rounds percents to whole numbers', () => {
  assert.equal(describeSign(0, -0.333), 'ate 33% less than normal');
  assert.equal(describeSign(1, -0.005), 'drank 1% less than normal');
});

test('describeSign: zero change', () => {
  assert.equal(describeSign(0, 0), 'ate 0% more than normal');
});

test('describeSign: symptoms use their name', () => {
  assert.equal(describeSign(4, 1), 'not eating');
  assert.equal(describeSign(5, 1), 'vomiting');
  assert.equal(describeSign(8, 1), 'coughing');
});

test('describeSign: low-food days, singular and plural', () => {
  assert.equal(describeSign(9, 1), '1 low-food day in a row');
  assert.equal(describeSign(9, 3), '3 low-food days in a row');
});

test('describeSign: very large values still work', () => {
    assert.equal(describeSign(0, -12), "didn't eat");
});

test('describeSign: rejects bad indexes', () => {
  for (const bad of [-1, 10, 1.5, '0', null, undefined]) {
    assert.throws(() => describeSign(bad, 1), RangeError);
  }
});

test('describeSign: rejects bad values', () => {
  for (const bad of [NaN, Infinity, '0.4', null, undefined]) {
    assert.throws(() => describeSign(0, bad), TypeError);
  }
});

// ---------- topReasons ----------

test('topReasons: returns the biggest reasons first', () => {
  const features = [-0.4, 0, 0, 0, 0, 1, 0, 1, 0, 3];
  const weights = [-2, 0, 0, 0, 0, 1.5, 0, 0.2, 0, 0.4];
  // food: 0.8, vomiting: 1.5, low energy: 0.2, low days: 1.2
  assert.deepEqual(topReasons(features, weights), [
    'vomiting',
    '3 low-food days in a row',
    'ate 40% less than normal',
  ]);
});

test('topReasons: respects the limit', () => {
  const features = [-0.4, 0, 0, 0, 0, 1, 0, 1, 0, 3];
  const weights = [-2, 0, 0, 0, 0, 1.5, 0, 0.2, 0, 0.4];
  assert.deepEqual(topReasons(features, weights, 1), ['vomiting']);
});

test('topReasons: skips signs that lower the chance', () => {
  const features = [0.5, 0, 0, 0, 0, 1, 0, 0, 0, 0];
  const weights = [-2, 0, 0, 0, 0, 1, 0, 0, 0, 0];
  // eating more lowers the chance, so only vomiting counts
  assert.deepEqual(topReasons(features, weights), ['vomiting']);
});

test('topReasons: no reasons when nothing raises the chance', () => {
  assert.deepEqual(topReasons(ZEROS, ZEROS), []);
});

test('topReasons: limit bigger than the number of reasons', () => {
  const features = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0];
  const weights = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0];
  assert.deepEqual(topReasons(features, weights, 100), ['vomiting']);
});

test('topReasons: handles very large numbers', () => {
  const features = [-1e6, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const weights = [-1e6, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(topReasons(features, weights).length, 1);
});

test('topReasons: rejects bad arrays', () => {
  assert.throws(() => topReasons([], ZEROS), TypeError);
  assert.throws(() => topReasons(null, ZEROS), TypeError);
  assert.throws(() => topReasons(ZEROS, 'weights'), TypeError);
  assert.throws(() => topReasons([...ZEROS.slice(0, 9), NaN], ZEROS), TypeError);
  assert.throws(() => topReasons([...ZEROS.slice(0, 9), '1'], ZEROS), TypeError);
});

test('topReasons: rejects the wrong number of features', () => {
  assert.throws(() => topReasons(ZEROS.slice(0, 9), ZEROS), Error);
  assert.throws(() => topReasons(ZEROS, [...ZEROS, 0]), Error);
});

test('topReasons: rejects a bad limit', () => {
  for (const bad of [0, -1, 1.5, '3', null]) {
    assert.throws(() => topReasons(ZEROS, ZEROS, bad), TypeError);
  }
});

// ---------- learnedChanges ----------

test('learnedChanges: finds signs that matter more and less', () => {
  const oldWeights = [-1, 0, 0, 0, 0, 2, 0, 0, 0, 0];
  const newWeights = [-2, 0, 0, 0, 0, 1.5, 0, 0, 0, 0];
  assert.deepEqual(learnedChanges(oldWeights, newWeights), [
    { sign: 'changes in food', matters: 'more' },
    { sign: 'vomiting', matters: 'less' },
  ]);
});

test('learnedChanges: biggest change first, limited to 2 by default', () => {
  const oldWeights = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const newWeights = [0.5, 0, 0, 0, 0, 2, 0, 1, 0, 0];
  assert.deepEqual(learnedChanges(oldWeights, newWeights), [
    { sign: 'vomiting', matters: 'more' },
    { sign: 'low energy', matters: 'more' },
  ]);
});

test('learnedChanges: respects a custom limit', () => {
  const oldWeights = ZEROS;
  const newWeights = [0.5, 0, 0, 0, 0, 2, 0, 1, 0, 0];
  assert.equal(learnedChanges(oldWeights, newWeights, 3).length, 3);
});

test('learnedChanges: ignores tiny changes', () => {
  const newWeights = [0.005, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual(learnedChanges(ZEROS, newWeights), []);
});

test('learnedChanges: counts a change of exactly the minimum', () => {
  const newWeights = [0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(learnedChanges(ZEROS, newWeights).length, 1);
});

test('learnedChanges: no changes when weights are the same', () => {
  const weights = [-1, 0.5, 0, 0, 0, 2, 0, 0, 0, 0.3];
  assert.deepEqual(learnedChanges(weights, [...weights]), []);
});

test('learnedChanges: a sign flip with the same size is not a change', () => {
  const oldWeights = [-1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const newWeights = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual(learnedChanges(oldWeights, newWeights), []);
});

test('learnedChanges: rejects bad arrays', () => {
  assert.throws(() => learnedChanges([], ZEROS), TypeError);
  assert.throws(() => learnedChanges(ZEROS, null), TypeError);
  assert.throws(() => learnedChanges(ZEROS, [...ZEROS.slice(0, 9), NaN]), TypeError);
});

test('learnedChanges: rejects the wrong number of weights', () => {
  assert.throws(() => learnedChanges(ZEROS.slice(0, 9), ZEROS), Error);
});

test('learnedChanges: rejects a bad limit', () => {
  for (const bad of [0, -2, 2.5, '2']) {
    assert.throws(() => learnedChanges(ZEROS, ZEROS, bad), TypeError);
  }
});

// ---------- nextStep ----------

test('nextStep: high chance says call your vet', () => {
  assert.equal(nextStep(0.9).level, 'high');
  assert.equal(nextStep(1).level, 'high');
  assert.equal(nextStep(0.9).advice, 'Call your vet.');
});

test('nextStep: boundary at 70%', () => {
  assert.equal(nextStep(0.7).level, 'high');
  assert.equal(nextStep(0.6999).level, 'medium');
});

test('nextStep: boundary at 50%', () => {
  assert.equal(nextStep(0.5).level, 'medium');
  assert.equal(nextStep(0.4999).level, 'low');
});

test('nextStep: low chance looks normal', () => {
  assert.equal(nextStep(0).level, 'low');
  assert.equal(nextStep(0.2).label, 'Looks normal');
});

test('nextStep: rejects bad chances', () => {
  for (const bad of [-0.1, 1.1, NaN, Infinity, '0.8', null, undefined]) {
    assert.throws(() => nextStep(bad), RangeError);
  }
});

// ---------- petInsight ----------

function makeEntry(date, food, symptoms = []) {
  return {
    petName: 'Jake',
    date: new Date(date),
    food,
    water: 500,
    activity: 60,
    weight: 20,
    symptoms,
  };
}

const PAST = [
  makeEntry('2026-12-01', 200),
  makeEntry('2026-11-30', 200),
  makeEntry('2026-11-29', 200),
];

const WEIGHTS = [-2, 0, 0, 0, 0, 1.5, 0, 0.2, 0, 0.4];

test('petInsight: returns old and new chances, reasons, and next step', () => {
  const latest = makeEntry('2026-12-02', 120, ['vomiting']);
  const oldModel = { weights: ZEROS, bias: 0 };
  const newModel = { weights: WEIGHTS, bias: 0 };
  const result = petInsight(latest, PAST, oldModel, newModel);

  assert.equal(result.petName, 'Jake');
  assert.deepEqual(result.date, latest.date);
  assert.equal(result.oldChance, 0.5);
  assert.ok(result.newChance > result.oldChance);
  assert.ok(result.reasons.includes('vomiting'));
  assert.ok(['high', 'medium', 'low'].includes(result.level));
  assert.equal(typeof result.advice, 'string');
});

test('petInsight: old chance is null when there was no old model', () => {
  const latest = makeEntry('2026-12-02', 200);
  const result = petInsight(latest, PAST, null, { weights: WEIGHTS, bias: 0 });
  assert.equal(result.oldChance, null);
});

test('petInsight: high chance says needs attention', () => {
  const latest = makeEntry('2026-12-02', 200);
  const result = petInsight(latest, PAST, null, { weights: ZEROS, bias: 5 });
  assert.equal(result.level, 'high');
  assert.equal(result.label, 'Needs attention');
});

test('petInsight: low chance looks normal', () => {
  const latest = makeEntry('2026-12-02', 200);
  const result = petInsight(latest, PAST, null, { weights: ZEROS, bias: -5 });
  assert.equal(result.level, 'low');
  assert.deepEqual(result.reasons, []);
});

test('petInsight: works with no past entries', () => {
  const latest = makeEntry('2026-12-02', 200, ['coughing']);
  const result = petInsight(latest, [], null, { weights: WEIGHTS, bias: 0 });
  assert.equal(typeof result.newChance, 'number');
});

test('petInsight: rejects a missing latest entry', () => {
  const model = { weights: WEIGHTS, bias: 0 };
  assert.throws(() => petInsight(undefined, PAST, null, model), TypeError);
  assert.throws(() => petInsight(null, PAST, null, model), TypeError);
});

test('petInsight: rejects past that is not an array', () => {
  const latest = makeEntry('2026-12-02', 200);
  const model = { weights: WEIGHTS, bias: 0 };
  assert.throws(() => petInsight(latest, null, null, model), TypeError);
  assert.throws(() => petInsight(latest, 'past', null, model), TypeError);
});

test('petInsight: rejects a bad new model', () => {
  const latest = makeEntry('2026-12-02', 200);
  assert.throws(() => petInsight(latest, PAST, null, null), TypeError);
  assert.throws(() => petInsight(latest, PAST, null, { bias: 0 }), TypeError);
  assert.throws(
    () => petInsight(latest, PAST, null, { weights: WEIGHTS, bias: 'x' }),
    TypeError,
  );
});

test('petInsight: rejects a bad old model', () => {
  const latest = makeEntry('2026-12-02', 200);
  const model = { weights: WEIGHTS, bias: 0 };
  assert.throws(() => petInsight(latest, PAST, {}, model), TypeError);
  assert.throws(
    () => petInsight(latest, PAST, { weights: WEIGHTS, bias: NaN }, model),
    TypeError,
  );
});

test('petInsight: rejects an entry with bad numbers', () => {
  const latest = { ...makeEntry('2026-12-02', 200), food: 'lots' };
  const model = { weights: WEIGHTS, bias: 0 };
  assert.throws(() => petInsight(latest, PAST, null, model), TypeError);
});

test('describeSign: a 100% drop means none at all', () => {
  assert.equal(describeSign(0, -1), "didn't eat");
  assert.equal(describeSign(1, -1), "didn't drink");
  assert.equal(describeSign(2, -1), 'got no exercise');
});

test('describeSign: just under a 100% drop still shows a percent', () => {
  assert.equal(describeSign(0, -0.99), 'ate 99% less than normal');
});

test('describeSign: a 100% weight drop still shows a percent', () => {
  assert.equal(describeSign(3, -1), 'weight is 100% lower than normal');
});

test('describeSign: a 100% increase still shows a percent', () => {
  assert.equal(describeSign(0, 1), 'ate 100% more than normal');
});