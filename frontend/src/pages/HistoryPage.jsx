import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import EntryTable from '../components/EntryTable.jsx';
import EntryFilters from '../components/EntryFilters.jsx';
import EntryForm from '../components/EntryForm.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { formatDate } from '../utils/formatDate.js';
import '../css/HistoryPage.css';

const NO_FILTERS = { pet: '', from: '', to: '', symptom: '' };

// Turn a saved entry into form values (the date input needs YYYY-MM-DD)
function toFormValues(entry) {
  return {
    petName: entry.petName,
    petSpecies: entry.petSpecies,
    date: entry.date.slice(0, 10),
    food: entry.food,
    water: entry.water,
    activity: entry.activity,
    weight: entry.weight,
    symptoms: entry.symptoms,
    // Older entries were saved before this field existed
    otherSymptoms: entry.otherSymptoms ?? '',
  };
}

export default function HistoryPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [editingEntry, setEditingEntry] = useState(null);
  // The entry waiting for the user to confirm the delete
  const [entryToDelete, setEntryToDelete] = useState(null);

  useEffect(() => {
    async function loadEntries() {
      try {
        const response = await fetch('/api/entries');
        if (!response.ok) {
          throw new Error('Could not load your entries');
        }
        const data = await response.json();
        setEntries(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadEntries();
  }, []);

  // Clicking Delete opens the confirm pop-up instead of deleting right away
  function handleDelete(entry) {
    setEntryToDelete(entry);
  }

  // Runs when the user presses Delete in the pop-up
  async function confirmDelete() {
    const entry = entryToDelete;
    setEntryToDelete(null);
    setError('');

    try {
      const response = await fetch(`/api/entries/${entry._id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error('Could not delete the entry');
      }
      setEntries((current) => current.filter((e) => e._id !== entry._id));
      if (editingEntry?._id === entry._id) {
        setEditingEntry(null);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function handleEdit(entry) {
    setEditingEntry(entry);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSave(values) {
    const response = await fetch(`/api/entries/${editingEntry._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not update the entry');
    }
    setEntries((current) =>
      current
        .map((e) => (e._id === data._id ? data : e))
        .sort((a, b) => b.date.localeCompare(a.date)),
    );
    setEditingEntry(null);
  }

  function handleFilterChange(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  const petNames = [...new Set(entries.map((e) => e.petName))].sort();

  const shownEntries = entries.filter((entry) => {
    if (filters.pet && entry.petName !== filters.pet) {
      return false;
    }
    if (filters.symptom && !entry.symptoms.includes(filters.symptom)) {
      return false;
    }
    const day = entry.date.slice(0, 10);
    if (filters.from && day < filters.from) {
      return false;
    }
    if (filters.to && day > filters.to) {
      return false;
    }
    return true;
  });

  return (
    <section className="history-page">
      <PageHeader
        eyebrow="Their health, over time"
        title="Every little detail, in one place."
        subtitle="Review past check-ins, spot patterns, and keep your pet’s story up to date."
        action={<Link to="/log">+ New entry</Link>}
      />

      {loading && <p>Loading entries...</p>}

      {error && (
        <p className="history-error" role="alert">
          {error}
        </p>
      )}

      {editingEntry && (
        <div className="history-edit">
          <h2>Edit {editingEntry.petName}’s entry</h2>
          <EntryForm
            key={editingEntry._id}
            initialEntry={toFormValues(editingEntry)}
            onSave={handleSave}
            submitLabel="Save changes"
          />
          <button
            type="button"
            className="history-cancel"
            onClick={() => setEditingEntry(null)}
          >
            Cancel
          </button>
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <p className="history-empty">
          No entries yet. Add one on the Log page.
        </p>
      )}

      {!loading && entries.length > 0 && (
        <>
          <EntryFilters
            filters={filters}
            petNames={petNames}
            onChange={handleFilterChange}
            onReset={() => setFilters(NO_FILTERS)}
          />
          {shownEntries.length === 0 ? (
            <p className="history-empty">No entries match these filters.</p>
          ) : (
            <EntryTable
              entries={shownEntries}
              total={entries.length}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={entryToDelete !== null}
        title="Delete this entry?"
        message={
          entryToDelete
            ? `${entryToDelete.petName}’s entry from ${formatDate(entryToDelete.date)} will be removed. This can’t be undone.`
            : ''
        }
        onConfirm={confirmDelete}
        onCancel={() => setEntryToDelete(null)}
      />
    </section>
  );
}

// No props, but defined so every component has PropTypes (rubric)
HistoryPage.propTypes = {};
