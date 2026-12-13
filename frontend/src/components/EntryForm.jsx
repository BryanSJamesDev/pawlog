import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import '../css/EntryForm.css';
import { SPECIES } from '../utils/petIcon.js';

const SYMPTOMS = [
  'not eating',
  'vomiting',
  'diarrhea',
  'low energy',
  'coughing',
  'sneezing',
  'limping',
  'itching',
];

// Longest note allowed for symptoms not on the list (matches the backend)
const MAX_OTHER_LENGTH = 200;

// Fields that must be filled in, with the names users see
const REQUIRED_FIELDS = [
  { name: 'petName', label: 'Pet name' },
  { name: 'date', label: 'Date' },
  { name: 'food', label: 'Food' },
  { name: 'water', label: 'Water' },
  { name: 'activity', label: 'Exercise' },
  { name: 'weight', label: 'Weight' },
];

const NUMBER_FIELDS = ['food', 'water', 'activity', 'weight'];

// Finds every problem at once, so users can fix them all together
function findProblems(values) {
  const problems = {};

  for (const field of REQUIRED_FIELDS) {
    const value = values[field.name];

    if (value === null || value === undefined || String(value).trim() === '') {
      problems[field.name] = `${field.label} is required`;
    } else if (NUMBER_FIELDS.includes(field.name) && Number(value) < 0) {
      problems[field.name] = `${field.label} can’t be negative`;
    }
  }

  // You can't log how your pet is doing on a day that hasn't happened yet
  if (!problems.date && values.date > todayLocal()) {
    problems.date = 'Date can’t be in the future';
  }

  return problems;
}

// Today's date as YYYY-MM-DD in the user's time zone (toISOString uses UTC)
function todayLocal() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

// A YYYY-MM-DD date as words, like "Monday, December 7"
function formatLongDate(dateString) {
  // Adding T00:00 reads it as local time, so it doesn't show a day early
  const date = new Date(`${dateString}T00:00`);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

const EMPTY_ENTRY = {
  petName: '',
  petSpecies: 'dog',
  date: '',
  food: '',
  water: '',
  activity: '',
  weight: '',
  symptoms: [],
  otherSymptoms: '',
};

export default function EntryForm({
  initialEntry = null,
  onSave,
  submitLabel = 'Save',
}) {
  // Older entries may not have every field (like otherSymptoms), so fill in blanks
  const [values, setValues] = useState(
    initialEntry
      ? { ...EMPTY_ENTRY, ...initialEntry }
      : { ...EMPTY_ENTRY, date: todayLocal() },
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  // null while loading, then the user's pets (empty if none or if loading failed)
  const [pets, setPets] = useState(null);

  // Load the user's pets for the pet dropdown
  useEffect(() => {
    async function loadPets() {
      try {
        const response = await fetch('/api/pets');
        if (!response.ok) {
          throw new Error('Could not load pets');
        }
        const data = await response.json();
        setPets(Array.isArray(data) ? data : []);
      } catch {
        // If pets can't load, fall back to typing the name
        setPets([]);
      }
    }
    loadPets();
  }, []);

  // Remove a field's error as soon as the user changes it
  function clearFieldError(name) {
    setFieldErrors((current) => {
      if (!current[name]) {
        return current;
      }
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    clearFieldError(name);
  }

  // Picking a pet also fills in its species, if it's one the form knows
  function handlePetChoice(event) {
    const petName = event.target.value;
    const pet = pets?.find((p) => p.name === petName);
    const knownSpecies = SPECIES.some((s) => s.value === pet?.species);

    setValues((current) => ({
      ...current,
      petName,
      petSpecies: knownSpecies ? pet.species : current.petSpecies,
    }));
    clearFieldError('petName');
  }

  function toggleSymptom(symptom) {
    setValues((current) => {
      const exists = current.symptoms.includes(symptom);
      const symptoms = exists
        ? current.symptoms.filter((s) => s !== symptom)
        : [...current.symptoms, symptom];
      return { ...current, symptoms };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const problems = findProblems(values);
    setFieldErrors(problems);

    // Stop here if anything is missing
    if (Object.keys(problems).length > 0) {
      setError('');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      await onSave(values);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // Tells screen readers which fields have errors
  function errorProps(name) {
    return fieldErrors[name]
      ? { 'aria-invalid': true, 'aria-describedby': `${name}-error` }
      : {};
  }

  // The error message under a field
  function renderFieldError(name) {
    return fieldErrors[name] ? (
      <p id={`${name}-error`} className="entry-field-error">
        {fieldErrors[name]}
      </p>
    ) : null;
  }

  // Pet names for the dropdown. When editing an old entry whose pet
  // isn't on the Pets page anymore, keep its name as an option.
  const petNames = pets ? pets.map((p) => p.name) : [];
  if (values.petName && !petNames.includes(values.petName)) {
    petNames.push(values.petName);
  }

  // Use a dropdown while loading or when there are pets, a text box if there are none
  const useDropdown = pets === null || petNames.length > 0;

  const problemList = Object.values(fieldErrors);

  return (
    <form className="entry-form" onSubmit={handleSubmit} noValidate>
      {values.date && (
        <p className="entry-date-note">
          {values.date === todayLocal()
            ? `Logging how ${values.petName || 'your pet'} is doing today, `
            : `Logging how ${values.petName || 'your pet'} was doing on `}
          <strong>{formatLongDate(values.date)}</strong>
        </p>
      )}

      <p className="entry-required-note">
        Fields marked <span className="entry-required">*</span> are required.
      </p>

      {problemList.length > 0 && (
        <div className="entry-error" role="alert">
          <p>Please fix these before saving:</p>
          <ul>
            {problemList.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="entry-grid">
        <div className="entry-field">
          <label htmlFor="petName">
            Pet{' '}
            <span className="entry-required" aria-hidden="true">
              *
            </span>
          </label>
          {useDropdown ? (
            <select
              id="petName"
              name="petName"
              value={values.petName}
              onChange={handlePetChoice}
              disabled={pets === null}
              required
              {...errorProps('petName')}
            >
              <option value="">
                {pets === null ? 'Loading your pets...' : 'Choose a pet'}
              </option>
              {petNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="petName"
              name="petName"
              type="text"
              value={values.petName}
              onChange={handleChange}
              required
              {...errorProps('petName')}
            />
          )}
          {renderFieldError('petName')}
        </div>

        <div className="entry-field">
          <label htmlFor="petSpecies">Species</label>
          <select
            id="petSpecies"
            name="petSpecies"
            value={values.petSpecies}
            onChange={handleChange}
          >
            {SPECIES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.icon} {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="entry-field">
          <label htmlFor="date">
            Date{' '}
            <span className="entry-required" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="date"
            name="date"
            type="date"
            max={todayLocal()}
            value={values.date}
            onChange={handleChange}
            required
            {...errorProps('date')}
          />
          {renderFieldError('date')}
        </div>

        <div className="entry-field">
          <label htmlFor="food">
            Food (cups){' '}
            <span className="entry-required" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="food"
            name="food"
            type="number"
            min="0"
            step="0.1"
            value={values.food}
            onChange={handleChange}
            required
            {...errorProps('food')}
          />
          {renderFieldError('food')}
        </div>

        <div className="entry-field">
          <label htmlFor="water">
            Water (cups){' '}
            <span className="entry-required" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="water"
            name="water"
            type="number"
            min="0"
            step="0.1"
            value={values.water}
            onChange={handleChange}
            required
            {...errorProps('water')}
          />
          {renderFieldError('water')}
        </div>

        <div className="entry-field">
          <label htmlFor="activity">
            Exercise (minutes){' '}
            <span className="entry-required" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="activity"
            name="activity"
            type="number"
            min="0"
            step="1"
            value={values.activity}
            onChange={handleChange}
            required
            {...errorProps('activity')}
          />
          {renderFieldError('activity')}
        </div>

        <div className="entry-field">
          <label htmlFor="weight">
            Weight (lbs){' '}
            <span className="entry-required" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="weight"
            name="weight"
            type="number"
            min="0"
            step="0.1"
            value={values.weight}
            onChange={handleChange}
            required
            {...errorProps('weight')}
          />
          {renderFieldError('weight')}
        </div>
      </div>

      <fieldset className="entry-symptoms">
        <legend>Symptoms</legend>
        {SYMPTOMS.map((symptom) => (
          <label key={symptom}>
            <input
              type="checkbox"
              checked={values.symptoms.includes(symptom)}
              onChange={() => toggleSymptom(symptom)}
            />
            {symptom}
          </label>
        ))}
      </fieldset>

      <div className="entry-field entry-other">
        <label htmlFor="otherSymptoms">Other symptoms (optional)</label>
        <input
          id="otherSymptoms"
          name="otherSymptoms"
          type="text"
          maxLength={MAX_OTHER_LENGTH}
          placeholder="Anything not listed, like red eyes or shaking"
          value={values.otherSymptoms}
          onChange={handleChange}
          aria-describedby="otherSymptoms-hint"
        />
        <p id="otherSymptoms-hint" className="entry-hint">
          Saved for you and your vet. {values.otherSymptoms.length}/
          {MAX_OTHER_LENGTH} characters
        </p>
      </div>

      {error && (
        <p className="entry-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}

EntryForm.propTypes = {
  initialEntry: PropTypes.shape({
    petName: PropTypes.string,
    petSpecies: PropTypes.string,
    date: PropTypes.string,
    food: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    water: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    activity: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    weight: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    symptoms: PropTypes.arrayOf(PropTypes.string),
    otherSymptoms: PropTypes.string,
  }),
  onSave: PropTypes.func.isRequired,
  submitLabel: PropTypes.string,
};
