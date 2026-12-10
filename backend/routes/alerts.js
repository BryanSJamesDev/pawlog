import { Router } from 'express';
import { getDB } from '../db/connection.js';
import { requireLogin } from '../auth/requireLogin.js';
import { ObjectId } from 'mongodb';
import { loadModel, saveModel } from '../ml/modelStore.js';
import { trainFromEntries } from '../ml/trainModel.js';
import { getBaseline } from '../ml/features.js';
import { PAST_WINDOW } from '../ml/buildTrainingData.js';
import { petInsight, learnedChanges } from '../ml/insights.js';

// Entries at or above this probability show up as alerts
const ALERT_THRESHOLD = 0.5;

const router = Router();

// Every alerts route needs a logged-in user
router.use(requireLogin);

router.get('/', async (req, res) => {
  try {
    const db = await getDB();

    // Find this user's alerts, newest first
    const alerts = await db
      .collection('entries')
      .find({
        userId: req.user._id.toString(),
        predictedProbability: { $gte: ALERT_THRESHOLD },
      })
      .sort({ date: -1 })
      .toArray();

    // Add each alert's "usual" values: the average of that pet's earlier entries
    const entriesCollection = db.collection('entries');
    const alertsWithUsual = await Promise.all(
      alerts.map(async (alert) => {
        const past = await entriesCollection
          .find({
            userId: alert.userId,
            petName: alert.petName,
            date: { $lt: alert.date },
          })
          .sort({ date: -1 })
          .limit(PAST_WINDOW)
          .toArray();
        return { ...alert, usual: getBaseline(past) };
      }),
    );

    // If the saved model is invalid, show the page without accuracy instead of failing
    let model = null;
    try {
      model = await loadModel(db.collection('models'));
    } catch (error) {
      console.warn('Saved model could not be loaded', error);
    }

    res.json({
      alerts: alertsWithUsual,
      accuracy: model?.accuracy ?? null,
      trainedOn: model?.trainedOn ?? null,
    });
  } catch (error) {
    console.error('Failed to load alerts', error);
    res.status(500).json({ error: 'Failed to load alerts' });
  }
});

router.post('/retrain', async (req, res) => {
  try {
    const db = await getDB();
    const entriesCollection = db.collection('entries');

    // An old model can be invalid (like after adding symptoms), so treat it as none
    let oldModel = null;
    try {
      oldModel = await loadModel(db.collection('models'));
    } catch (error) {
      console.warn(
        'Old model could not be loaded, retraining from scratch',
        error,
      );
    }

    // Load every entry (all users plus seed data so everyone's feedback helps)
    const entries = await entriesCollection.find({}).toArray();

    // Train on the entries
    const result = trainFromEntries(entries);

    // Save the retrained model and metadata
    await saveModel(db.collection('models'), result.model, {
      accuracy: result.accuracy,
      trainedOn: result.trainedOn,
    });

    // Which signs the model now takes more or less seriously
    const learned = oldModel
      ? learnedChanges(oldModel.weights, result.model.weights)
      : [];

    // Build results for each of this user's pets, using their latest entry
    const userId = req.user._id.toString();
    const petNames = await entriesCollection.distinct('petName', { userId });

    const pets = await Promise.all(
      petNames.map(async (petName) => {
        const [latest, ...past] = await entriesCollection
          .find({ userId, petName })
          .sort({ date: -1 })
          .limit(PAST_WINDOW + 1)
          .toArray();

        const insight = petInsight(
          latest,
          past,
          oldModel ?? null,
          result.model,
        );

        // Add the vet's contact info from the pet's profile, if it's saved
        const profile = await db
          .collection('pets')
          .findOne({ userId, name: petName });

        return {
          ...insight,
          vetName: profile?.vetName ?? '',
          vetPhone: profile?.vetPhone ?? '',
        };
      }),
    );

    // Send back the accuracy, what changed, and each pet's results
    res.json({
      accuracy: result.accuracy,
      oldAccuracy: oldModel?.accuracy ?? null,
      trainedOn: result.trainedOn,
      learned,
      pets,
    });
  } catch (error) {
    console.error('Failed to retrain the model', error);
    res.status(500).json({ error: 'Failed to retrain the model' });
  }
});

router.post('/:id/feedback', async (req, res) => {
  try {
    // Check if ID is valid
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid entry id' });
    }

    // Check that needsAttention is a boolean
    const { needsAttention } = req.body ?? {};
    if (typeof needsAttention !== 'boolean') {
      return res
        .status(400)
        .json({ error: 'needsAttention must be true or false' });
    }

    // Save it to the database, ensuring ownership via userId
    const db = await getDB();
    const updated = await db
      .collection('entries')
      .findOneAndUpdate(
        { _id: new ObjectId(req.params.id), userId: req.user._id.toString() },
        { $set: { needsAttention, fromFeedback: true } },
        { returnDocument: 'after' },
      );

    // If entry doesn't exist or isn't owned by user
    if (!updated) {
      return res.status(404).json({ error: 'Entry not found' });
    }

    // Return the updated entry document
    res.json(updated);
  } catch (error) {
    // Log error and return 500
    console.error('Failed to save feedback', error);
    res.status(500).json({ error: 'Failed to save feedback' });
  }
});

export default router;
