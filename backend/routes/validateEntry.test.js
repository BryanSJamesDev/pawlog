import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateEntry, MAX_OTHER_LENGTH } from './validateEntry.js';
import { extractFeatures, SYMPTOMS, FEATURE_COUNT } from '../ml/features.js';

// A valid body like the form would send
function validBody(overrides = {}) {
  return {
    petName: 'Luna',
    petSpecies: 'dog',
    date: '2026-11-04',
    food: 2,
    water: 3,
    activity: 45,
    weight: 50,
    symptoms: [],
    ...overrides,
  };
}

// validateEntry: normal cases
test('validateEntry returns a clean entry for valid input', () => {
  const result = validateEntry(validBody());
  assert.deepEqual(result, {
    petName: 'Luna',
    petSpecies: 'dog',
    date: new Date('2026-11-04'),
    food: 2,
    water: 3,
    activity: 45,
    weight: 50,
    symptoms: [],
    otherSymptoms: '',
  });
});

test('validateEntry trims pet name and species', () => {
  const result = validateEntry(
    validBody({ petName: '  Luna  ', petSpecies: ' cat ' }),
  );
  assert.equal(result.petName, 'Luna');
  assert.equal(result.petSpecies, 'cat');
});

test('validateEntry converts number strings from forms into numbers', () => {
  const result = validateEntry(
    validBody({ food: '1.5', water: '3', activity: '30', weight: '12.25' }),
  );
  assert.equal(result.food, 1.5);
  assert.equal(result.water, 3);
  assert.equal(result.activity, 30);
  assert.equal(result.weight, 12.25);
});

test('validateEntry turns a date string into a Date', () => {
  const result = validateEntry(validBody());
  assert.ok(result.date instanceof Date);
});

test('validateEntry accepts a Date object', () => {
  const date = new Date('2026-11-04');
  assert.equal(
    validateEntry(validBody({ date })).date.getTime(),
    date.getTime(),
  );
});

test('validateEntry lowercases symptoms', () => {
  const result = validateEntry(
    validBody({ symptoms: ['Vomiting', 'LOW ENERGY'] }),
  );
  assert.deepEqual(result.symptoms, ['vomiting', 'low energy']);
});

test('validateEntry accepts the new symptoms', () => {
  const result = validateEntry(
    validBody({ symptoms: ['sneezing', 'limping', 'itching'] }),
  );
  assert.deepEqual(result.symptoms, ['sneezing', 'limping', 'itching']);
});

test('validateEntry lowercases the new symptoms too', () => {
  const result = validateEntry(
    validBody({ symptoms: ['Sneezing', 'ITCHING'] }),
  );
  assert.deepEqual(result.symptoms, ['sneezing', 'itching']);
});

test('validateEntry removes duplicate symptoms', () => {
  const result = validateEntry(
    validBody({ symptoms: ['vomiting', 'Vomiting', 'coughing'] }),
  );
  assert.deepEqual(result.symptoms, ['vomiting', 'coughing']);
});

test('validateEntry treats missing or null symptoms as none', () => {
  const noSymptoms = validBody();
  delete noSymptoms.symptoms;
  assert.deepEqual(validateEntry(noSymptoms).symptoms, []);
  assert.deepEqual(validateEntry(validBody({ symptoms: null })).symptoms, []);
});

test('validateEntry drops fields users should not control', () => {
  const result = validateEntry(
    validBody({
      userId: 'someone-else',
      needsAttention: true,
      predictedProbability: 0.99,
      _id: 'abc123',
      isAdmin: true,
    }),
  );
  assert.deepEqual(Object.keys(result).sort(), [
    'activity',
    'date',
    'food',
    'otherSymptoms',
    'petName',
    'petSpecies',
    'symptoms',
    'water',
    'weight',
  ]);
});

test('validateEntry does not change the original body', () => {
  const body = validBody({
    petName: ' Luna ',
    food: '2',
    symptoms: ['Vomiting'],
    otherSymptoms: '  red eyes  ',
  });
  const copy = structuredClone(body);
  validateEntry(body);
  assert.deepEqual(body, copy);
});

test('validateEntry output works with extractFeatures', () => {
  const clean = validateEntry(
    validBody({ symptoms: ['Vomiting', 'Itching'], otherSymptoms: 'red eyes' }),
  );
  assert.equal(extractFeatures(clean, []).length, FEATURE_COUNT);
});

// otherSymptoms: normal cases
test('validateEntry keeps a note for other symptoms', () => {
  const result = validateEntry(
    validBody({ otherSymptoms: 'red, watery eyes' }),
  );
  assert.equal(result.otherSymptoms, 'red, watery eyes');
});

test('validateEntry trims the other symptoms note', () => {
  const result = validateEntry(validBody({ otherSymptoms: '   red eyes   ' }));
  assert.equal(result.otherSymptoms, 'red eyes');
});

test('validateEntry treats a missing, null, or blank note as empty', () => {
  assert.equal(validateEntry(validBody()).otherSymptoms, '');
  assert.equal(
    validateEntry(validBody({ otherSymptoms: null })).otherSymptoms,
    '',
  );
  assert.equal(
    validateEntry(validBody({ otherSymptoms: '' })).otherSymptoms,
    '',
  );
  assert.equal(
    validateEntry(validBody({ otherSymptoms: '   ' })).otherSymptoms,
    '',
  );
});

test('the other symptoms note does not change the features', () => {
  const plain = validateEntry(validBody());
  const withNote = validateEntry(validBody({ otherSymptoms: 'red eyes' }));
  assert.deepEqual(extractFeatures(withNote, []), extractFeatures(plain, []));
});

// otherSymptoms: boundary cases
test('validateEntry allows a note of exactly the max length', () => {
  const note = 'a'.repeat(MAX_OTHER_LENGTH);
  assert.equal(
    validateEntry(validBody({ otherSymptoms: note })).otherSymptoms,
    note,
  );
});

test('validateEntry checks the max length after trimming', () => {
  const note = `  ${'a'.repeat(MAX_OTHER_LENGTH)}  `;
  assert.equal(
    validateEntry(validBody({ otherSymptoms: note })).otherSymptoms.length,
    MAX_OTHER_LENGTH,
  );
});

test('validateEntry rejects a note over the max length', () => {
  const note = 'a'.repeat(MAX_OTHER_LENGTH + 1);
  assert.throws(() => validateEntry(validBody({ otherSymptoms: note })), Error);
});

test('validateEntry rejects a very long note', () => {
  const note = 'a'.repeat(100000);
  assert.throws(() => validateEntry(validBody({ otherSymptoms: note })), Error);
});

// otherSymptoms: error handling
test('validateEntry rejects a note that is not text', () => {
  for (const bad of [123, true, ['red eyes'], { note: 'red eyes' }]) {
    assert.throws(
      () => validateEntry(validBody({ otherSymptoms: bad })),
      Error,
    );
  }
});

// validateEntry: boundary and large inputs
test('validateEntry allows 0 for every number', () => {
  const result = validateEntry(
    validBody({ food: 0, water: '0', activity: 0, weight: 0 }),
  );
  assert.equal(result.food, 0);
  assert.equal(result.water, 0);
});

test('validateEntry allows very large numbers', () => {
  assert.equal(validateEntry(validBody({ weight: 1e9 })).weight, 1e9);
});

test('validateEntry allows every symptom at once', () => {
  assert.deepEqual(
    validateEntry(validBody({ symptoms: [...SYMPTOMS] })).symptoms,
    SYMPTOMS,
  );
});

test('validateEntry handles a very long pet name', () => {
  const name = 'L'.repeat(10000);
  assert.equal(validateEntry(validBody({ petName: name })).petName, name);
});

// validateEntry: error handling
test('validateEntry rejects a body that is not an object', () => {
  assert.throws(() => validateEntry(null), Error);
  assert.throws(() => validateEntry(undefined), Error);
  assert.throws(() => validateEntry('entry'), Error);
  assert.throws(() => validateEntry([validBody()]), Error);
  assert.throws(() => validateEntry(), Error);
});

test('validateEntry rejects a missing or blank pet name', () => {
  const noName = validBody();
  delete noName.petName;
  assert.throws(() => validateEntry(noName), Error);
  assert.throws(() => validateEntry(validBody({ petName: '' })), Error);
  assert.throws(() => validateEntry(validBody({ petName: '   ' })), Error);
  assert.throws(() => validateEntry(validBody({ petName: 123 })), Error);
  assert.throws(() => validateEntry(validBody({ petName: null })), Error);
});

test('validateEntry rejects a missing or blank species', () => {
  assert.throws(() => validateEntry(validBody({ petSpecies: '' })), Error);
  assert.throws(() => validateEntry(validBody({ petSpecies: '  ' })), Error);
  assert.throws(() => validateEntry(validBody({ petSpecies: ['dog'] })), Error);
});

test('validateEntry rejects a missing or bad date', () => {
  const noDate = validBody();
  delete noDate.date;
  assert.throws(() => validateEntry(noDate), Error);
  assert.throws(() => validateEntry(validBody({ date: null })), Error);
  assert.throws(() => validateEntry(validBody({ date: '' })), Error);
  assert.throws(() => validateEntry(validBody({ date: 'not a date' })), Error);
  assert.throws(
    () => validateEntry(validBody({ date: new Date('nope') })),
    Error,
  );
});

test('validateEntry rejects blank number fields instead of saving 0', () => {
  for (const field of ['food', 'water', 'activity', 'weight']) {
    assert.throws(
      () => validateEntry(validBody({ [field]: '' })),
      Error,
      `${field} ''`,
    );
    assert.throws(
      () => validateEntry(validBody({ [field]: '   ' })),
      Error,
      `${field} spaces`,
    );
    assert.throws(
      () => validateEntry(validBody({ [field]: null })),
      Error,
      `${field} null`,
    );
    assert.throws(
      () => validateEntry(validBody({ [field]: undefined })),
      Error,
      `${field} undefined`,
    );
  }
});

test('validateEntry rejects true/false instead of saving 1 or 0', () => {
  for (const field of ['food', 'water', 'activity', 'weight']) {
    assert.throws(() => validateEntry(validBody({ [field]: true })), Error);
    assert.throws(() => validateEntry(validBody({ [field]: false })), Error);
  }
});

test('validateEntry rejects number fields that are not numbers', () => {
  for (const field of ['food', 'water', 'activity', 'weight']) {
    assert.throws(() => validateEntry(validBody({ [field]: 'abc' })), Error);
    assert.throws(() => validateEntry(validBody({ [field]: [2] })), Error);
    assert.throws(
      () => validateEntry(validBody({ [field]: { amount: 2 } })),
      Error,
    );
  }
});

test('validateEntry rejects negative numbers', () => {
  for (const field of ['food', 'water', 'activity', 'weight']) {
    assert.throws(() => validateEntry(validBody({ [field]: -1 })), Error);
    assert.throws(() => validateEntry(validBody({ [field]: '-2' })), Error);
  }
});

test('validateEntry rejects NaN and Infinity', () => {
  assert.throws(() => validateEntry(validBody({ food: NaN })), Error);
  assert.throws(() => validateEntry(validBody({ water: Infinity })), Error);
  assert.throws(() => validateEntry(validBody({ weight: 'Infinity' })), Error);
});

test('validateEntry rejects symptoms that are not an array', () => {
  assert.throws(
    () => validateEntry(validBody({ symptoms: 'vomiting' })),
    Error,
  );
  assert.throws(
    () => validateEntry(validBody({ symptoms: { 0: 'vomiting' } })),
    Error,
  );
});

test('validateEntry rejects symptoms that are not strings', () => {
  assert.throws(() => validateEntry(validBody({ symptoms: [1] })), Error);
  assert.throws(() => validateEntry(validBody({ symptoms: [null] })), Error);
  assert.throws(
    () => validateEntry(validBody({ symptoms: ['vomiting', true] })),
    Error,
  );
});

test('validateEntry rejects symptoms not on the list', () => {
  assert.throws(
    () => validateEntry(validBody({ symptoms: ['wheezing'] })),
    Error,
  );
  assert.throws(
    () => validateEntry(validBody({ symptoms: ['vomiting', 'shaking'] })),
    Error,
  );
  assert.throws(() => validateEntry(validBody({ symptoms: [''] })), Error);
});

// ---------- future dates ----------

const DAY_MS = 24 * 60 * 60 * 1000;

test('validateEntry allows today', () => {
  const today = new Date().toISOString().slice(0, 10);
  assert.ok(validateEntry(validBody({ date: today })).date instanceof Date);
});

test('validateEntry allows a past date', () => {
  const lastWeek = new Date(Date.now() - 7 * DAY_MS);
  assert.ok(validateEntry(validBody({ date: lastWeek })).date instanceof Date);
});

test('validateEntry allows a date just ahead in UTC (time zone slack)', () => {
  const laterToday = new Date(Date.now() + 12 * 60 * 60 * 1000);
  assert.ok(
    validateEntry(validBody({ date: laterToday })).date instanceof Date,
  );
});

test('validateEntry rejects a date a few days in the future', () => {
  const inThreeDays = new Date(Date.now() + 3 * DAY_MS);
  assert.throws(
    () => validateEntry(validBody({ date: inThreeDays })),
    /future/,
  );
});

test('validateEntry rejects a date far in the future', () => {
  assert.throws(
    () => validateEntry(validBody({ date: '2099-01-01' })),
    /future/,
  );
});
