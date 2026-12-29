import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MissionRecord } from '../lib/orbital';

const STORAGE_KEY = 'og-missions-v1';

interface MissionsPageProps {
  floodMapping: boolean;
  onFloodChange: (v: boolean) => void;
}

function loadMissions(): MissionRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MissionRecord =>
        typeof item?.id === 'string' &&
        typeof item?.name === 'string' &&
        typeof item?.date === 'string' &&
        typeof item?.notes === 'string'
    );
  } catch {
    return [];
  }
}

export function MissionsPage({ floodMapping, onFloodChange }: MissionsPageProps) {
  const [missions, setMissions] = useState<MissionRecord[]>(() =>
    typeof window !== 'undefined' ? loadMissions() : []
  );
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
    } catch {
      // ignore storage quota failures
    }
  }, [missions]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !date) {
      setError('Enter a mission name and date.');
      return;
    }
    const next: MissionRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      date,
      notes: notes.trim(),
    };
    setMissions((prev) => [next, ...prev]);
    setName('');
    setDate('');
    setNotes('');
    setError('');
    setFormOpen(false);
  };

  const handleDelete = (id: string) => {
    setMissions((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <section className="pointer-events-auto pt-2 pb-12 max-w-[680px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--ink)]">Missions</h1>
          <p className="text-xs text-[var(--dim)]">
            Saved locally in your browser. Changes persist after refresh.
          </p>
        </div>

        <button
          type="button"
          data-testid="add-mission-btn"
          onClick={() => {
            setFormOpen((open) => !open);
            setError('');
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sun)] bg-[var(--sun)] px-3.5 py-1.5 text-xs font-semibold text-[var(--well)] hover:opacity-90 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add mission
        </button>
      </div>

      {/* Existing flood mapping decision input kept accessible here */}
      <div
        data-ui-panel
        className="rounded-xl border border-[#0A4FB0] bg-[#03142E] p-4"
      >
        <label className="flex items-start gap-2.5 text-xs text-[var(--ink)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={floodMapping}
            onChange={(e) => onFloodChange(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-[var(--line)]/60 bg-[var(--well)] accent-[var(--sun)]"
          />
          <span>
            Flood mapping is scheduled at hour 18{' '}
            <span className="text-[var(--dim)]">(shared with Alerts decision checks)</span>
          </span>
        </label>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          data-ui-panel
          data-testid="mission-form"
          className="rounded-xl border border-[#1E90FF] bg-[#03142E] shadow-[0_0_18px_rgba(30,144,255,0.25)] p-4 sm:p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-[var(--ink)]">New mission</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="block text-[11px] text-[var(--dim)]">Name</span>
              <input
                id="mission-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Meghna delta pass"
                className="w-full rounded-lg border border-[var(--line)]/50 bg-[var(--well)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--sun)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="block text-[11px] text-[var(--dim)]">Date</span>
              <input
                id="mission-date-input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)]/50 bg-[var(--well)] px-3 py-2 text-xs text-[var(--ink)] font-mono-num focus:border-[var(--sun)] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] text-[var(--dim)]">Notes</span>
            <textarea
              id="mission-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional mission notes"
              className="w-full rounded-lg border border-[var(--line)]/50 bg-[var(--well)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--sun)] focus:outline-none"
            />
          </label>

          {error && <p className="text-[11px] text-[var(--deb)]">{error}</p>}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              data-testid="save-mission-btn"
              className="rounded-full border border-[var(--sun)] bg-[var(--sun)] px-3.5 py-1.5 text-xs font-semibold text-[var(--well)] cursor-pointer"
            >
              Save mission
            </button>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setError('');
              }}
              className="rounded-full border border-[var(--line)]/50 bg-[var(--well)] px-3.5 py-1.5 text-xs text-[var(--dim)] hover:text-[var(--ink)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {missions.length === 0 ? (
        <div
          data-ui-panel
          data-testid="missions-empty"
          className="rounded-xl border border-[#0A4FB0] bg-[#03142E] p-6 text-center space-y-3"
        >
          <p className="text-sm font-medium text-[var(--ink)]">No missions yet</p>
          {!formOpen && (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)]/55 bg-[var(--well)] px-3.5 py-1.5 text-xs text-[var(--ink)] hover:border-[var(--sun)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--sun)]" />
              Add mission
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-3" data-testid="missions-list">
          {missions.map((m) => (
            <li
              key={m.id}
              data-ui-panel
              className="rounded-xl border border-[#0A4FB0] bg-[#03142E] p-4 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-sm font-semibold text-[var(--ink)]">{m.name}</h3>
                  <span className="font-mono-num text-[11px] text-[var(--sun)]">{m.date}</span>
                </div>
                {m.notes && (
                  <p className="text-xs leading-relaxed text-[var(--dim)] whitespace-pre-wrap">
                    {m.notes}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleDelete(m.id)}
                aria-label={`Delete ${m.name}`}
                data-testid={`delete-mission-${m.id}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)]/45 bg-[var(--well)] px-2.5 py-1 text-[11px] text-[var(--dim)] hover:border-[var(--deb)] hover:text-[var(--deb)] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
