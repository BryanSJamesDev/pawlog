import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trainFromEntries, seededRandom } from './trainModel.js';
import { saveModel, loadModel } from './modelStore.js';
import { generateEntries } from '../seed/generateEntries.js';
import { trainTestSplit } from './logisticRegression.js';
import { SYMPTOMS, FEATURE_COUNT } from './features.js';

// Seeded random: same numbers every run, so results can be compared
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// Helper to build a small labeled entry
function e(day, food, needsAttention, petName = 'Luna') {
  return {
    userId: 'u1',
    petName,
    date: new Date(2026, 9, day),
    food,
    water: 4,
    activity: 40,
    weight: 10,
    symptoms: [],
    needsAttention,
  };
}

// 10 labeled entries with both answers
function tenLabeled() {
  const entries = [];
  for (let day = 1; day <= 10; day++) {
    entries.push(e(day, day % 2 === 0 ? 1 : 2, day % 2 === 0));
  }
  return entries;
}

const seedData = generateEntries({
  petCount: 20,
  endDate: new Date(2026, 10, 1),
  random: seeded(7),
});

// trainFromEntries: normal cases
test('trainFromEntries returns a model, an accuracy, and a training count', () => {
  const result = trainFromEntries(seedData, { random: seeded(1) });
  assert.equal(result.model.weights.length, FEATURE_COUNT);
  assert.ok(Number.isFinite(result.model.bias));
  assert.ok(result.accuracy >= 0 && result.accuracy <= 1);
  assert.equal(typeof result.trainedOn, 'number');
});

test('trainFromEntries trains on 80% of the labeled entries', () => {
  const result = trainFromEntries(seedData, { random: seeded(1) });
  assert.equal(
    result.trainedOn,
    seedData.length - Math.round(seedData.length * 0.2),
  );
});

test('trainFromEntries scores well on unseen seed data', () => {
  const result = trainFromEntries(generateEntries({ random: seeded(3) }), {
    random: seeded(4),
  });
  assert.ok(result.accuracy > 0.75, `accuracy was ${result.accuracy}`);
});

test('the model learns the new symptoms as warning signs from seed data', () => {
  const result = trainFromEntries(generateEntries({ random: seeded(3) }), {
    random: seeded(4),
  });
  // Symptom flags start after the 4 change-from-normal features
  for (const symptom of ['sneezing', 'limping', 'itching']) {
    const weight = result.model.weights[4 + SYMPTOMS.indexOf(symptom)];
    assert.ok(weight > 0, `${symptom} weight was ${weight}`);
  }
});

test('unlabeled entries are not counted as training rows', () => {
  const unlabeled = seedData
    .slice(0, 50)
    .map((x) => ({ ...x, needsAttention: null }));
  const withUnlabeled = trainFromEntries(
    [...seedData.slice(50), ...unlabeled],
    { random: seeded(1) },
  );
  const labeledCount = seedData.length - 50;
  assert.equal(
    withUnlabeled.trainedOn,
    labeledCount - Math.round(labeledCount * 0.2),
  );
});

test('the same seeded random gives the same model every time', () => {
  const a = trainFromEntries(seedData, { random: seeded(9) });
  const b = trainFromEntries(seedData, { random: seeded(9) });
  assert.deepEqual(a, b);
});

test('trainFromEntries uses the learningRate and epochs it is given', () => {
  const short = trainFromEntries(seedData, { epochs: 1, random: seeded(1) });
  const long = trainFromEntries(seedData, { epochs: 300, random: seeded(1) });
  assert.notDeepEqual(short.model, long.model);
});

test('trainFromEntries does not change the input entries', () => {
  const entries = tenLabeled();
  const copy = entries.map((x) => ({ ...x }));
  trainFromEntries(entries, { random: seeded(1) });
  assert.deepEqual(entries, copy);
});

test('the trained model can be saved and loaded', async () => {
  const store = new Map();
  const collection = {
    async replaceOne(filter, doc) {
      store.set(filter._id, doc);
    },
    async findOne(filter) {
      return store.get(filter._id) ?? null;
    },
  };
  const result = trainFromEntries(seedData, { random: seeded(1) });
  await saveModel(collection, result.model, {
    accuracy: result.accuracy,
    trainedOn: result.trainedOn,
  });
  const loaded = await loadModel(collection);
  assert.equal(loaded.accuracy, result.accuracy);
});

// trainFromEntries: boundary cases
test('trainFromEntries works with exactly 10 labeled entries', () => {
  const result = trainFromEntries(tenLabeled(), { random: seeded(1) });
  assert.equal(result.trainedOn, 8);
});

test('trainFromEntries rejects 9 labeled entries', () => {
  assert.throws(
    () => trainFromEntries(tenLabeled().slice(0, 9)),
    /at least 10/,
  );
});

test('trainFromEntries rejects 10 entries when some are unlabeled', () => {
  const entries = tenLabeled();
  entries[0].needsAttention = null;
  assert.throws(() => trainFromEntries(entries), /at least 10/);
});

test('trainFromEntries rejects an empty list', () => {
  assert.throws(() => trainFromEntries([]), /at least 10/);
});

test('trainFromEntries rejects data with only one kind of answer', () => {
  const allTrue = tenLabeled().map((x) => ({ ...x, needsAttention: true }));
  const allFalse = tenLabeled().map((x) => ({ ...x, needsAttention: false }));
  assert.throws(() => trainFromEntries(allTrue), /both/);
  assert.throws(() => trainFromEntries(allFalse), /both/);
});

// trainFromEntries: error handling
test('trainFromEntries rejects entries that are not an array', () => {
  assert.throws(() => trainFromEntries(null), TypeError);
  assert.throws(() => trainFromEntries('entries'), TypeError);
});

test('trainFromEntries rejects badly shaped entries', () => {
  assert.throws(() => trainFromEntries([{ food: 2 }]), TypeError);
});

test('trainFromEntries rejects bad training options', () => {
  assert.throws(() => trainFromEntries(tenLabeled(), { epochs: 0 }), Error);
  assert.throws(
    () => trainFromEntries(tenLabeled(), { learningRate: -1 }),
    Error,
  );
  assert.throws(
    () => trainFromEntries(tenLabeled(), { random: 'abc' }),
    TypeError,
  );
});

// ---------- seededRandom ----------

test('seededRandom: same seed gives the same numbers', () => {
  const a = seededRandom(42);
  const b = seededRandom(42);
  for (let i = 0; i < 20; i++) {
    assert.equal(a(), b());
  }
});

test('seededRandom: different seeds give different numbers', () => {
  const a = seededRandom(1);
  const b = seededRandom(2);
  assert.notEqual(a(), b());
});

test('seededRandom: numbers are from 0 up to (not including) 1', () => {
  const random = seededRandom(42);
  for (let i = 0; i < 10000; i++) {
    const value = random();
    assert.ok(value >= 0 && value < 1, `got ${value}`);
  }
});

test('seededRandom: numbers are not all the same', () => {
  const random = seededRandom(42);
  const values = new Set();
  for (let i = 0; i < 100; i++) {
    values.add(random());
  }
  assert.ok(values.size > 90);
});

test('seededRandom: works with 0 and negative seeds', () => {
  const zero = seededRandom(0)();
  const negative = seededRandom(-5)();
  assert.ok(zero >= 0 && zero < 1);
  assert.ok(negative >= 0 && negative < 1);
});

test('seededRandom: works with a very large seed', () => {
  const value = seededRandom(Number.MAX_SAFE_INTEGER)();
  assert.ok(value >= 0 && value < 1);
});

test('seededRandom: rejects bad seeds', () => {
  for (const bad of [1.5, '42', null, undefined, NaN, Infinity]) {
    assert.throws(() => seededRandom(bad), TypeError);
  }
});

test('seededRandom: gives the same train/test split every time', () => {
  const X = Array.from({ length: 50 }, (_, i) => [i]);
  const y = Array.from({ length: 50 }, (_, i) => i % 2);
  const first = trainTestSplit(X, y, 0.2, seededRandom(42));
  const second = trainTestSplit(X, y, 0.2, seededRandom(42));
  assert.deepEqual(first.XTest, second.XTest);
  assert.deepEqual(first.XTrain, second.XTrain);
});

// ---------- feedback weighting ----------

// Every 3rd day is sick. The first few sick days can be marked
// as false alarms from user feedback.
function makePetHistory(count, falseAlarms = 0) {
  let flipped = 0;
  return Array.from({ length: count }, (_, i) => {
    const sick = i % 3 === 0;
    const entry = {
      userId: 'user1',
      petName: 'Jake',
      date: new Date(2024, 0, 1 + i),
      food: sick ? 80 : 200,
      water: 500,
      activity: sick ? 10 : 60,
      weight: 20,
      symptoms: sick ? ['vomiting'] : [],
      needsAttention: sick,
    };
    if (sick && flipped < falseAlarms) {
      entry.needsAttention = false;
      entry.fromFeedback = true;
      flipped++;
    }
    return entry;
  });
}

test('trainFromEntries: same entries give the same model every time', () => {
  const entries = makePetHistory(60, 3);
  const first = trainFromEntries(entries);
  const second = trainFromEntries(entries);
  assert.deepEqual(first.model, second.model);
  assert.equal(first.accuracy, second.accuracy);
});

test('trainFromEntries: trainedOn counts each feedback entry once', () => {
  // 55 seed rows: 11 test, 44 train. Plus 5 feedback rows.
  const result = trainFromEntries(makePetHistory(60, 5));
  assert.equal(result.trainedOn, 49);
});

test('trainFromEntries: heavier feedback moves the model more', () => {
  const entries = makePetHistory(60, 6);
  const light = trainFromEntries(entries, { feedbackWeight: 1 });
  const heavy = trainFromEntries(entries, { feedbackWeight: 10 });
  // The false alarms all had vomiting, so heavy feedback should trust vomiting less
  assert.ok(heavy.model.weights[5] < light.model.weights[5]);
});

test('trainFromEntries: feedback weight does nothing when there is no feedback', () => {
  const entries = makePetHistory(60);
  const light = trainFromEntries(entries, { feedbackWeight: 1 });
  const heavy = trainFromEntries(entries, { feedbackWeight: 10 });
  assert.deepEqual(light.model, heavy.model);
});

test('trainFromEntries: works with a very large feedback weight', () => {
  const result = trainFromEntries(makePetHistory(60, 3), {
    feedbackWeight: 1000,
  });
  assert.equal(result.model.weights.length, FEATURE_COUNT);
});

test('trainFromEntries: needs enough seed rows, not counting feedback', () => {
  // 11 entries with 2 feedback rows leaves 9 seed rows
  assert.throws(() => trainFromEntries(makePetHistory(11, 2)), /at least/);
});

test('trainFromEntries: rejects a bad feedback weight', () => {
  const entries = makePetHistory(60, 3);
  for (const bad of [0, -1, 1.5, '10', null]) {
    assert.throws(
      () => trainFromEntries(entries, { feedbackWeight: bad }),
      TypeError,
    );
  }
});
