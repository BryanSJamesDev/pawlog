import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import AlertCard from '../components/AlertCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import '../css/AlertsPage.css';

// Turn a probability like 0.783 into 78
const toPercent = (value) => Math.round(value * 100);

export default function AlertsPage({ onToReviewChange }) {
  const [alerts, setAlerts] = useState([]);
  const [accuracy, setAccuracy] = useState(null);
  const [trainedOn, setTrainedOn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [retraining, setRetraining] = useState(false);
  const [insights, setInsights] = useState(null);
  
  // Load alerts when the page first opens.
  useEffect(() => {
    async function loadAlerts() {
      try {
        const response = await fetch('/api/alerts');

        if (!response.ok) {
          throw new Error('Could not load alerts');
        }

        const data = await response.json();

        setAlerts(data.alerts);
        setAccuracy(data.accuracy);
        setTrainedOn(data.trainedOn);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadAlerts();
  }, []);

  // Save the user's feedback for an alert.
  async function handleFeedback(alert, needsAttention) {
    setSavingId(alert._id);
    setError('');

    try {
      const response = await fetch(`/api/alerts/${alert._id}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ needsAttention }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Could not save your answer');
      }

      // Merge, so the alert keeps its "usual" values (the feedback response doesn't include them)
      setAlerts((current) =>
        current.map((a) => (a._id === data._id ? { ...a, ...data } : a)),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  // Retrain the model using the latest feedback.
  async function handleRetrain() {
    setRetraining(true);
    setMessage('');
    setError('');
    setInsights(null);

      try {
        const oldAccuracy = accuracy;
        const answered = alerts.filter((a) => a.needsAttention !== null).length;

        const response = await fetch('/api/alerts/retrain', {
            method: 'POST',
      });

      const data = await response.json();
      setInsights({ learned: data.learned, pets: data.pets });
      if (!response.ok) {
        throw new Error(data.error || 'Could not retrain the model');
      }

      setAccuracy(data.accuracy);
      setTrainedOn(data.trainedOn);

      const oldPercent = Math.round(oldAccuracy * 100);
      const newPercent = Math.round(data.accuracy * 100);
      const answerText = answered === 1 ? '1 answer' : `${answered} answers`;

      if (oldAccuracy === null) {
        setMessage(
          `Thanks! PawLog is now trained with your feedback. Accuracy: ${newPercent}%.`,
        );
      } else if (newPercent > oldPercent) {
        setMessage(
          `Thanks! PawLog learned from your ${answerText}. Accuracy went up from ${oldPercent}% to ${newPercent}%.`,
        );
      } else if (newPercent === oldPercent) {
        setMessage(
          `Thanks! PawLog learned from your ${answerText}. Accuracy stayed at ${newPercent}%.`,
        );
      } else {
        setMessage(
          `Thanks! PawLog learned from your ${answerText}. Accuracy changed from ${oldPercent}% to ${newPercent}%.`,
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setRetraining(false);
    }
  }

  // Separate alerts that still need feedback from reviewed alerts.
  const toReview = alerts.filter((a) => a.needsAttention === null);
  const reviewed = alerts.filter((a) => a.needsAttention !== null);

  // Keep the navbar badge in sync whenever the to-review count changes
  useEffect(() => {
    if (!loading && onToReviewChange) {
      onToReviewChange(toReview.length);
    }
  }, [loading, toReview.length, onToReviewChange]);
  
    // e.g. "changes in food more seriously, and coughing less seriously"
  const learnedText = insights?.learned
    .map((item) => `${item.sign} ${item.matters} seriously`)
    .join(', and ');

  return (
    <section className="alerts-page">
      <PageHeader
        eyebrow="A little extra attention"
        title="Notice changes. Take the next step."
        subtitle="PawLog’s model looks for unusual days, so you can check in sooner."
      />
      <div className="alerts-banner">
        <div>
          <p className="alerts-accuracy">
            {accuracy !== null
              ? `Model accuracy: ${Math.round(accuracy * 100)}%`
              : 'No model trained yet'}
          </p>

          {trainedOn !== null && (
            <p className="alerts-trained">
              Trained on {trainedOn} entries. Your feedback helps it tell an off
              day from a real change.
            </p>
          )}
        </div>

        <button type="button" onClick={handleRetrain} disabled={retraining}>
          {retraining ? 'Retraining...' : 'Retrain with my feedback'}
        </button>
      </div>
      
      {message && (
        <p className="alerts-success" role="status">
          {message}
        </p>
      )}

      {insights && (
        <section className="insights" aria-labelledby="insights-title">
          <h2 id="insights-title">What PawLog found</h2>

          {insights.learned.length > 0 && (
            <p className="insights-learned">
              From your answers, PawLog now takes {learnedText}.
            </p>
          )}

          {insights.pets.map((pet) => (
            <article
              key={pet.petName}
              className={`insight-card insight-${pet.level}`}
            >
              <h3>
                {pet.petName}: {pet.label}
              </h3>

              <p className="insight-chance">
                Chance something’s wrong:{' '}
                {pet.oldChance !== null &&
                  `was ${toPercent(pet.oldChance)}%, now `}
                <strong>{toPercent(pet.newChance)}%</strong>
              </p>

              {pet.reasons.length > 0 && (
                <p>
                  {pet.level === 'low' ? 'Small things noticed' : 'What stood out'}
                  : {pet.reasons.join(', ')}.
                </p>
              )}

              <p className="insight-advice">
                <strong>Next step:</strong> {pet.advice}
              </p>
            </article>
          ))}
        </section>
      )}

      {error && (
        <p className="alerts-error" role="alert">
          {error}
        </p>
      )}

      {loading && <p>Loading alerts...</p>}

      {!loading && (
        <>
          <h2>To review ({toReview.length})</h2>

          {toReview.length === 0 ? (
            <p className="alerts-empty">Nothing to review right now.</p>
          ) : (
            toReview.map((a) => (
              <AlertCard
                key={a._id}
                alert={a}
                onFeedback={handleFeedback}
                saving={savingId === a._id}
              />
            ))
          )}

          {reviewed.length > 0 && (
            <>
              <h2>Reviewed ({reviewed.length})</h2>

              {reviewed.map((a) => (
                <AlertCard
                  key={a._id}
                  alert={a}
                  onFeedback={handleFeedback}
                  saving={savingId === a._id}
                />
              ))}
            </>
          )}
        </>
      )}

      <p className="alerts-note">
        Alerts are not veterinary advice. If you’re concerned about symptoms or
        a sudden change, contact your veterinarian.
      </p>
    </section>
  );
}

AlertsPage.propTypes = {
  onToReviewChange: PropTypes.func,
};
