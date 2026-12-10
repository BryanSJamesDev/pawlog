import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { buildTrainingData } from './buildTrainingData.js';
import { train, accuracy, trainTestSplit } from './logisticRegression.js';
import { saveModel } from './modelStore.js';

// Fewer than this and the accuracy score means nothing
const MIN_TRAINING_ROWS = 10;

// Fixed seed so every retrain uses the same train/test split
const SPLIT_SEED = 42;

// Each user answer counts this many times in training
const FEEDBACK_WEIGHT = 10;
/**
 * Makes a random number generator that gives the same numbers
 * every time for the same seed (mulberry32).
 *
 * @param {number} seed - Whole number to start from
 * @returns {Function} Function that returns numbers from 0 up to (not including) 1
 */
export function seededRandom(seed) {
  if (!Number.isInteger(seed)) {
    throw new TypeError('Seed must be a whole number');
  }

  let state = seed >>> 0;

  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Trains a logistic regression model on historical database entries,
 * evaluates its accuracy, and returns the trained model with performance metrics.
 * User feedback counts extra in training and is kept out of the test set.
 *
 * @param {Array} entries - All entry objects from the database
 * @param {Object} [options={}] - Training options (learningRate, epochs, random, feedbackWeight)
 * @returns {{ model: Object, accuracy: number, trainedOn: number }}
 */
export function trainFromEntries(entries, options = {}) {
  // Pull out settings with defaults
  const {
    learningRate = 0.5,
    epochs = 500,
    random = seededRandom(SPLIT_SEED),
    feedbackWeight = FEEDBACK_WEIGHT,
  } = options;

  // Check that feedbackWeight is a whole number greater than 0
  if (!Number.isInteger(feedbackWeight) || feedbackWeight <= 0) {
    throw new TypeError(
      'Feedback weight must be a whole number greater than 0',
    );
  }

  // Build training data (this also validates the entries)
  const { X, y, isFeedback } = buildTrainingData(entries);

  // Check that y has a mix of 1s and 0s
  if (X.length > 0 && (!y.includes(0) || !y.includes(1))) {
    throw new Error(
      'Training data must contain both positive and negative labels.',
    );
  }

  // Separate seed data from user feedback
  const baseX = [];
  const baseY = [];
  const feedbackX = [];
  const feedbackY = [];

  for (let i = 0; i < X.length; i++) {
    if (isFeedback[i]) {
      feedbackX.push(X[i]);
      feedbackY.push(y[i]);
    } else {
      baseX.push(X[i]);
      baseY.push(y[i]);
    }
  }

  // Check for minimum training row requirement (seed data only, for a fair test)
  if (baseX.length < MIN_TRAINING_ROWS) {
    throw new Error(
      `Need at least ${MIN_TRAINING_ROWS} labeled entries to train (found ${baseX.length}).`,
    );
  }

  // Split seed data into training and testing sets (80% train, 20% test)
  const split = trainTestSplit(baseX, baseY, 0.2, random);

  // Add each user answer to training feedbackWeight times
  const XTrain = [...split.XTrain];
  const yTrain = [...split.yTrain];

  for (let i = 0; i < feedbackX.length; i++) {
    for (let copy = 0; copy < feedbackWeight; copy++) {
      XTrain.push(feedbackX[i]);
      yTrain.push(feedbackY[i]);
    }
  }

  // Train on the training portion
  const model = train(XTrain, yTrain, { learningRate, epochs });

  // Score on the test portion (seed data only)
  const score = accuracy(split.XTest, split.yTest, model);

  // Return model, accuracy score, and how many different entries it learned from
  return {
    model,
    accuracy: score,
    trainedOn: split.XTrain.length + feedbackX.length,
  };
}

/**
 * Trains the model on every entry in the database and saves it.
 */
async function main() {
  try {
    const { getDB } = await import('../db/connection.js');
    const db = await getDB();
    // All entries, including unlabeled ones, since they count as past for other entries
    const entries = await db.collection('entries').find({}).toArray();
    const result = trainFromEntries(entries);
    await saveModel(db.collection('models'), result.model, {
      accuracy: result.accuracy,
      trainedOn: result.trainedOn,
    });
    console.log(
      `Trained on ${result.trainedOn} entries. Test accuracy: ${(result.accuracy * 100).toFixed(1)}%`,
    );
    process.exit(0);
  } catch (error) {
    console.error('Training failed:', error);
    process.exit(1);
  }
}

// Only run when called directly (npm run train), not when a test imports this file
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
