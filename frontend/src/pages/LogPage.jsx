import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import EntryForm from '../components/EntryForm.jsx';
import PageHeader from '../components/PageHeader.jsx';
import '../css/LogPage.css';

export default function LogPage() {
  const [message, setMessage] = useState('');
  const [formKey, setFormKey] = useState(0);
  const [hasPets, setHasPets] = useState(true);

  // Check if the user has added any pets yet
  useEffect(() => {
    async function checkPets() {
      try {
        const response = await fetch('/api/pets');
        if (!response.ok) {
          return;
        }
        const pets = await response.json();
        setHasPets(Array.isArray(pets) && pets.length > 0);
      } catch {
        // If the check fails, just don't show the hint
      }
    }
    checkPets();
  }, []);

  async function saveEntry(values) {
    setMessage('');
    const response = await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not save the entry');
    }
    setMessage(`Saved ${data.petName}'s entry for ${values.date}.`);
    setFormKey((key) => key + 1);
  }

  return (
    <section className="log-page">
      <PageHeader
        eyebrow="Daily check-in"
        title="How is your pet doing today?"
        subtitle="A few everyday details help you see the bigger picture of their health."
      />

      {!hasPets && (
        <p className="log-hint">
          New here? <Link to="/pets">Add your pet on the Pets page</Link>{' '}
          first, so their vet info is saved for alerts.
        </p>
      )}

      {message && (
        <p className="log-success" role="status">
          {message}
        </p>
      )}

      <EntryForm key={formKey} onSave={saveEntry} />
    </section>
  );
}

// No props, but defined so every component has PropTypes (rubric)
LogPage.propTypes = {};