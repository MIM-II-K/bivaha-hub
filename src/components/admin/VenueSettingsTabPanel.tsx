import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Invitation } from '../../types/invitation';

interface VenueSettingsTabPanelProps {
  draft: Invitation;
  onChange: (next: Invitation) => void;
}

export function VenueSettingsTabPanel({ draft, onChange }: VenueSettingsTabPanelProps) {
  const [newMealOption, setNewMealOption] = useState('');

  const handleAddMealOption = () => {
    const trimmed = newMealOption.trim();
    if (!trimmed) return;
    if (draft.rsvpSettings.mealOptions.includes(trimmed)) {
      setNewMealOption('');
      return;
    }
    onChange({
      ...draft,
      rsvpSettings: {
        ...draft.rsvpSettings,
        mealOptions: [...draft.rsvpSettings.mealOptions, trimmed],
      },
    });
    setNewMealOption('');
  };

  return (
    <div className="space-y-8 p-6">
      {/* Venue Details */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-stone-900">Venue &amp; Directions</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-stone-700">Venue Name (English)</label>
            <input
              value={draft.venue.name.en}
              onChange={(e) =>
                onChange({
                  ...draft,
                  venue: { ...draft.venue, name: { ...draft.venue.name, en: e.target.value } },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Venue Name (नेपाली)</label>
            <input
              value={draft.venue.name.ne}
              onChange={(e) =>
                onChange({
                  ...draft,
                  venue: { ...draft.venue, name: { ...draft.venue.name, ne: e.target.value } },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Venue Address (English)</label>
            <input
              value={draft.venue.address.en}
              onChange={(e) =>
                onChange({
                  ...draft,
                  venue: { ...draft.venue, address: { ...draft.venue.address, en: e.target.value } },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Venue Address (नेपाली)</label>
            <input
              value={draft.venue.address.ne}
              onChange={(e) =>
                onChange({
                  ...draft,
                  venue: { ...draft.venue, address: { ...draft.venue.address, ne: e.target.value } },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Directions (English)</label>
            <textarea
              rows={2}
              value={draft.venue.directions.en}
              onChange={(e) =>
                onChange({
                  ...draft,
                  venue: {
                    ...draft.venue,
                    directions: { ...draft.venue.directions, en: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Directions (नेपाली)</label>
            <textarea
              rows={2}
              value={draft.venue.directions.ne}
              onChange={(e) =>
                onChange({
                  ...draft,
                  venue: {
                    ...draft.venue,
                    directions: { ...draft.venue.directions, ne: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Venue Map URL</label>
            <input
              value={draft.venue.mapUrl}
              onChange={(e) => onChange({ ...draft, venue: { ...draft.venue, mapUrl: e.target.value } })}
              placeholder="https://maps.google.com/..."
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Coordinates Label</label>
            <input
              value={draft.venue.coordinatesLabel}
              onChange={(e) =>
                onChange({ ...draft, venue: { ...draft.venue, coordinatesLabel: e.target.value } })
              }
              placeholder="27.6727° N · 85.3253° E"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-tabular text-sm"
            />
          </div>
        </div>
      </section>

      {/* Domain & Page Options */}
      <section className="space-y-4 border-t border-stone-200 pt-6">
        <h3 className="text-sm font-semibold text-stone-900">Routing &amp; Experience</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-stone-700">
              Custom Domain (Optional)
            </label>
            <input
              value={draft.customDomain ?? ''}
              onChange={(e) => onChange({ ...draft, customDomain: e.target.value })}
              placeholder="aaravandprisha.com.np"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={draft.hero.introEnabled}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    hero: { ...draft.hero, introEnabled: e.target.checked },
                  })
                }
                className="accent-[#7E1D1B]"
              />
              <span>Enable Skippable Intro Reveal</span>
            </label>
          </div>
        </div>
      </section>

      {/* RSVP Settings */}
      <section className="space-y-4 border-t border-stone-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-stone-900">RSVP Settings</h3>
          <div className="flex flex-wrap gap-5">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={draft.rsvpSettings.enabled}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    rsvpSettings: { ...draft.rsvpSettings, enabled: e.target.checked },
                  })
                }
                className="accent-[#7E1D1B]"
              />
              <span>Accept Public RSVPs</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={draft.rsvpSettings.askMealPreference}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    rsvpSettings: {
                      ...draft.rsvpSettings,
                      askMealPreference: e.target.checked,
                    },
                  })
                }
                className="accent-[#7E1D1B]"
              />
              <span>Ask Meal Preference</span>
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-stone-700">Max RSVP Party Size</label>
            <input
              type="number"
              min={1}
              max={20}
              value={draft.rsvpSettings.maxPartySize}
              onChange={(e) =>
                onChange({
                  ...draft,
                  rsvpSettings: {
                    ...draft.rsvpSettings,
                    maxPartySize: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">RSVP Deadline (ISO)</label>
            <input
              value={draft.rsvpSettings.deadlineIso}
              onChange={(e) =>
                onChange({
                  ...draft,
                  rsvpSettings: { ...draft.rsvpSettings, deadlineIso: e.target.value },
                })
              }
              placeholder="2027-02-01"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-tabular text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">RSVP Prompt (English)</label>
            <input
              value={draft.rsvpSettings.customPrompt.en}
              onChange={(e) =>
                onChange({
                  ...draft,
                  rsvpSettings: {
                    ...draft.rsvpSettings,
                    customPrompt: { ...draft.rsvpSettings.customPrompt, en: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">RSVP Prompt (नेपाली)</label>
            <input
              value={draft.rsvpSettings.customPrompt.ne}
              onChange={(e) =>
                onChange({
                  ...draft,
                  rsvpSettings: {
                    ...draft.rsvpSettings,
                    customPrompt: { ...draft.rsvpSettings.customPrompt, ne: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700">Meal Options</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {draft.rsvpSettings.mealOptions.map((opt) => (
              <span
                key={opt}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs"
              >
                {opt}
                <button
                  type="button"
                  aria-label={`Remove meal option ${opt}`}
                  onClick={() =>
                    onChange({
                      ...draft,
                      rsvpSettings: {
                        ...draft.rsvpSettings,
                        mealOptions: draft.rsvpSettings.mealOptions.filter((m) => m !== opt),
                      },
                    })
                  }
                  className="text-stone-500 hover:text-rose-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={newMealOption}
              onChange={(e) => setNewMealOption(e.target.value)}
              placeholder="Add meal option (e.g., Vegetarian)"
              className="flex-1 max-w-xs rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleAddMealOption}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </section>

      {/* Music Settings */}
      <section className="space-y-4 border-t border-stone-200 pt-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-900">Music (User-Triggered Only)</h3>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={draft.music.enabled}
              onChange={(e) =>
                onChange({ ...draft, music: { ...draft.music, enabled: e.target.checked } })
              }
              className="accent-[#7E1D1B]"
            />
            <span>Enable Music Player</span>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-stone-700">Track Title</label>
            <input
              value={draft.music.title}
              onChange={(e) =>
                onChange({ ...draft, music: { ...draft.music, title: e.target.value } })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Artist / Ensemble</label>
            <input
              value={draft.music.artist}
              onChange={(e) =>
                onChange({ ...draft, music: { ...draft.music, artist: e.target.value } })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Playback Mode</label>
            <select
              value={draft.music.mode}
              onChange={(e) =>
                onChange({
                  ...draft,
                  music: {
                    ...draft.music,
                    mode: e.target.value as 'synthesized-chime' | 'external-url',
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              <option value="synthesized-chime">Built-in Ambient Chime</option>
              <option value="external-url">External Audio URL (MP3/OGG)</option>
            </select>
          </div>
          {draft.music.mode === 'external-url' && (
            <div>
              <label className="block text-xs font-medium text-stone-700">Audio File URL</label>
              <input
                value={draft.music.audioUrl ?? ''}
                onChange={(e) =>
                  onChange({ ...draft, music: { ...draft.music, audioUrl: e.target.value } })
                }
                placeholder="https://example.com/song.mp3"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>
      </section>

      {/* Closing Section */}
      <section className="space-y-4 border-t border-stone-200 pt-6">
        <h3 className="text-sm font-semibold text-stone-900">Closing Message</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-stone-700">Closing Title (English)</label>
            <input
              value={draft.closing.title.en}
              onChange={(e) =>
                onChange({
                  ...draft,
                  closing: { ...draft.closing, title: { ...draft.closing.title, en: e.target.value } },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Closing Title (नेपाली)</label>
            <input
              value={draft.closing.title.ne}
              onChange={(e) =>
                onChange({
                  ...draft,
                  closing: { ...draft.closing, title: { ...draft.closing.title, ne: e.target.value } },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Message (English)</label>
            <textarea
              rows={2}
              value={draft.closing.message.en}
              onChange={(e) =>
                onChange({
                  ...draft,
                  closing: {
                    ...draft.closing,
                    message: { ...draft.closing.message, en: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Message (नेपाली)</label>
            <textarea
              rows={2}
              value={draft.closing.message.ne}
              onChange={(e) =>
                onChange({
                  ...draft,
                  closing: {
                    ...draft.closing,
                    message: { ...draft.closing.message, ne: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Sign-off (English)</label>
            <input
              value={draft.closing.signOff.en}
              onChange={(e) =>
                onChange({
                  ...draft,
                  closing: {
                    ...draft.closing,
                    signOff: { ...draft.closing.signOff, en: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Sign-off (नेपाली)</label>
            <input
              value={draft.closing.signOff.ne}
              onChange={(e) =>
                onChange({
                  ...draft,
                  closing: {
                    ...draft.closing,
                    signOff: { ...draft.closing.signOff, ne: e.target.value },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
