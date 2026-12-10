import { SYMPTOMS, extractFeatures } from './features.js';
import { predict } from './logisticRegression.js';

// Names for each feature, in the same order as extractFeatures
export const SIGN_NAMES = [
  'changes in food',
  'changes in water',
  'changes in exercise',
  'changes in weight',
  ...SYMPTOMS,
  'low-food days in a row',
];

// Chance cutoffs for the next step
const HIGH_CHANCE = 0.7;
const MEDIUM_CHANCE = 0.5;

// Smallest weight change that counts as the model learning something
const MIN_CHANGE = 0.01;

/**
 * Checks that a value is a non-empty array of finite numbers.
 *
 * @param {number[]} values - Array to check
 * @param {string} name - Name used in the error message
 * @throws {TypeError} If the array is empty or has non-numbers
 */
function checkNumberArray(values, name) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError(`${name} must be a non-empty array`);
  }

  for (const value of values) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new TypeError(`${name} must contain only finite numbers`);
    }
  }
}

/**
 * Checks that a limit is a whole number greater than 0.
 *
 * @param {number} limit - Limit to check
 * @throws {TypeError} If the limit is invalid
 */
function checkLimit(limit) {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new TypeError('Limit must be a whole number greater than 0');
  }
}

/**
 * Turns one feature into plain words for the pet owner.
 *
 * @param {number} index - Position of the feature (0 to 9)
 * @param {number} value - The feature's value for this entry
 * @returns {string} Plain-language description
 */
export function describeSign(index, value) {
  // Check that index is a valid feature position
  if (!Number.isInteger(index) || index < 0 || index >= SIGN_NAMES.length) {
    throw new RangeError(
      `Index must be a whole number from 0 to ${SIGN_NAMES.length - 1}`,
    );
  }

  // Check that value is a finite number
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError('Value must be a finite number');
  }

  const percent = Math.round(Math.abs(value) * 100);
  const lessOrMore = value < 0 ? 'less' : 'more';

  // A drop of 100% or more means none at all
  if (value <= -1) {
    if (index === 0) {
      return "didn't eat";
    }
    if (index === 1) {
      return "didn't drink";
    }
    if (index === 2) {
      return 'got no exercise';
    }
  }
  // Change-from-normal features
  if (index === 0) {
    return `ate ${percent}% ${lessOrMore} than normal`;
  }
  if (index === 1) {
    return `drank ${percent}% ${lessOrMore} than normal`;
  }
  if (index === 2) {
    return `got ${percent}% ${lessOrMore} exercise than normal`;
  }
  if (index === 3) {
    return `weight is ${percent}% ${value < 0 ? 'lower' : 'higher'} than normal`;
  }

  // Low-food days in a row
  if (index === SIGN_NAMES.length - 1) {
    return value === 1
      ? '1 low-food day in a row'
      : `${value} low-food days in a row`;
  }

  // Symptoms use their own name
  return SIGN_NAMES[index];
}

/**
 * Finds the signs that raise this entry's chance of a problem the most.
 *
 * @param {number[]} features - The entry's 10 features
 * @param {number[]} weights - The model's 10 weights
 * @param {number} limit - Most reasons to return
 * @returns {string[]} Plain-language reasons, biggest first
 */
export function topReasons(features, weights, limit = 3) {
  checkNumberArray(features, 'Features');
  checkNumberArray(weights, 'Weights');

  // Check that both arrays match the 10 known features
  if (
    features.length !== SIGN_NAMES.length ||
    weights.length !== SIGN_NAMES.length
  ) {
    throw new Error(
      `Features and weights must each have ${SIGN_NAMES.length} values`,
    );
  }

  checkLimit(limit);

  // How much each feature pushes the chance up (weight x value)
  return features
    .map((value, index) => ({ index, value, amount: value * weights[index] }))
    .filter((reason) => reason.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit)
    .map((reason) => describeSign(reason.index, reason.value));
}

/**
 * Compares old and new weights to see which signs the model now
 * treats as more or less important.
 *
 * @param {number[]} oldWeights - Weights before retraining
 * @param {number[]} newWeights - Weights after retraining
 * @param {number} limit - Most changes to return
 * @returns {{sign: string, matters: string}[]} Biggest changes first
 */
export function learnedChanges(oldWeights, newWeights, limit = 2) {
  checkNumberArray(oldWeights, 'Old weights');
  checkNumberArray(newWeights, 'New weights');

  // Check that both arrays match the 10 known features
  if (
    oldWeights.length !== SIGN_NAMES.length ||
    newWeights.length !== SIGN_NAMES.length
  ) {
    throw new Error(`Weights must each have ${SIGN_NAMES.length} values`);
  }

  checkLimit(limit);

  // A bigger weight (either direction) means the sign matters more
  return newWeights
    .map((weight, index) => ({
      index,
      change: Math.abs(weight) - Math.abs(oldWeights[index]),
    }))
    .filter((item) => Math.abs(item.change) >= MIN_CHANGE)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, limit)
    .map((item) => ({
      sign: SIGN_NAMES[item.index],
      matters: item.change > 0 ? 'more' : 'less',
    }));
}

/**
 * Picks the next step for the owner based on the chance of a problem.
 *
 * @param {number} chance - Probability from 0 to 1
 * @returns {{level: string, label: string, advice: string}}
 */
export function nextStep(chance) {
  if (
    typeof chance !== 'number' ||
    !Number.isFinite(chance) ||
    chance < 0 ||
    chance > 1
  ) {
    throw new RangeError('Chance must be a number from 0 to 1');
  }

  if (chance >= HIGH_CHANCE) {
    return {
      level: 'high',
      label: 'Needs attention',
      advice: 'Call your vet.',
    };
  }

  if (chance >= MEDIUM_CHANCE) {
    return {
      level: 'medium',
      label: 'Keep an eye on it',
      advice:
        'Log again tomorrow. If it keeps up for a day or two, call your vet.',
    };
  }

  return {
    level: 'low',
    label: 'Looks normal',
    advice: 'Nothing to worry about right now. Keep logging each day.',
  };
}

/**
 * Checks that a model has a weights array and a numeric bias.
 *
 * @param {Object} model - Model to check
 * @param {string} name - Name used in the error message
 * @throws {TypeError} If the model is invalid
 */
function checkModel(model, name) {
  if (
    !model ||
    !Array.isArray(model.weights) ||
    typeof model.bias !== 'number' ||
    !Number.isFinite(model.bias)
  ) {
    throw new TypeError(`${name} must have a weights array and a numeric bias`);
  }
}

/**
 * Builds the results for one pet after retraining: the chance before
 * and after, the reasons, and the next step.
 *
 * @param {Object} latest - The pet's most recent entry
 * @param {Object[]} past - The pet's earlier entries
 * @param {Object|null} oldModel - Model before retraining (null if none)
 * @param {Object} newModel - Model after retraining
 * @returns {Object} Results for this pet
 */
export function petInsight(latest, past, oldModel, newModel) {
  // Check that there is a latest entry
  if (!latest || typeof latest !== 'object') {
    throw new TypeError('Latest entry must be an object');
  }

  // Check that past is an array
  if (!Array.isArray(past)) {
    throw new TypeError('Past entries must be an array');
  }

  // Check both models (the old one can be missing)
  checkModel(newModel, 'New model');
  if (oldModel !== null) {
    checkModel(oldModel, 'Old model');
  }

  // Score the latest entry with both models
  const features = extractFeatures(latest, past);
  const newChance = predict(features, newModel.weights, newModel.bias);
  const oldChance =
    oldModel === null
      ? null
      : predict(features, oldModel.weights, oldModel.bias);

  return {
    petName: latest.petName,
    date: latest.date,
    oldChance,
    newChance,
    reasons: topReasons(features, newModel.weights),
    ...nextStep(newChance),
  };
}
