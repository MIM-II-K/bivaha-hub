import { useState } from 'react';
import { CalendarClock, Loader2, Music, Plus, RotateCcw, Upload, X } from 'lucide-react';
import { uploadMediaFile } from '../../services/mediaUpload';
import type { Invitation } from '../../types/invitation';
import {
  addDaysIso,
  DEFAULT_HOSTING_DAYS,
  resolveHostingStatus,
  toDateInputValue,
} from '../../utils/hostingExpiry';

interface VenueSettingsTabPanelProps {
  draft: Invitation;
  onChange: (next: Invitation) => void;
  onResetToDefaults?: () => Promise<void> | void;
}

export function VenueSettingsTabPanel({
  draft,
  onChange,
  onResetToDefaults,
}: VenueSettingsTabPanelProps) {
  const [newMealOption, setNewMealOption] = useState('');
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [musicUploadError, setMusicUploadError] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const hosting = resolveHostingStatus(draft);

  const handleMusicUpload = async (file: File) => {
    setMusicUploadError(null);
    setUploadingMusic(true);
    try {
      const uploaded = await uploadMediaFile(file, {
        allowVideo: false,
        allowAnyFile: true,
      });
      const cleanName = uploaded.originalName
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      onChange({
        ...draft,
        music: {
          ...draft.music,
          enabled: true,
          mode: 'external-url',
          audioUrl: uploaded.url,
          title: draft.music.title?.trim() && draft.music.mode === 'external-url'
            ? draft.music.title
            : cleanName || draft.music.title || 'Wedding Song',
        },
      });
    } catch (err) {
      setMusicUploadError(err instanceof Error ? err.message : 'Music upload failed.');
    } finally {
      setUploadingMusic(false);
    }
  };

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
              <option value="external-url">Custom Song / Audio File (MP3/M4A/WAV/OGG)</option>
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

        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3.5">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#7E1D1B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#641513]">
            {uploadingMusic ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>{uploadingMusic ? 'Uploading...' : 'Upload Music File'}</span>
            <input
              type="file"
              accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.weba"
              disabled={uploadingMusic}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleMusicUpload(file);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>
          {draft.music.audioUrl && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...draft,
                  music: {
                    ...draft.music,
                    mode: 'synthesized-chime',
                    audioUrl: '',
                  },
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              <X className="h-3.5 w-3.5" />
              <span>Reset to Default Chime</span>
            </button>
          )}
          <span className="text-[11px] text-stone-500">
            MP3, M4A, WAV, OGG, AAC, FLAC, or WebM audio up to 50 MB.
          </span>
        </div>

        {musicUploadError && (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {musicUploadError}
          </p>
        )}

        {draft.music.mode === 'external-url' && draft.music.audioUrl && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-stone-800">
              <Music className="h-3.5 w-3.5 text-[#7E1D1B]" />
              <span>Preview: {draft.music.title || 'Uploaded Song'}</span>
            </p>
            <audio controls preload="metadata" src={draft.music.audioUrl} className="w-full h-9" />
          </div>
        )}
      </section>

      {/* Hosting Duration & 45-Day Auto-Reset */}
      <section className="space-y-4 border-t border-stone-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#7E1D1B]" />
            <h3 className="text-sm font-semibold text-stone-900">
              Hosting Window &amp; 45-Day Auto-Reset
            </h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              !hosting.isManaged
                ? 'bg-stone-100 text-stone-600'
                : hosting.isExpired
                  ? 'bg-rose-100 text-rose-800'
                  : hosting.daysRemaining <= 7
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {!hosting.isManaged
              ? 'Default Template (Never Expires)'
              : hosting.isExpired
                ? 'Expired — Showing Default Values'
                : `${hosting.daysRemaining} ${hosting.daysRemaining === 1 ? 'day' : 'days'} left`}
          </span>
        </div>

        <p className="text-xs text-stone-600">
          Client names, photos, stories, and custom music remain live for{' '}
          <strong>{hosting.durationDays} days</strong> from the host date, then automatically revert
          to the default template values on public pages.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="hosting-start-date" className="block text-xs font-medium text-stone-700">
              Host Start Date
            </label>
            <input
              id="hosting-start-date"
              type="date"
              value={toDateInputValue(hosting.hostedAtIso)}
              onChange={(e) => {
                const nextStart = e.target.value
                  ? new Date(`${e.target.value}T00:00:00.000Z`).toISOString()
                  : new Date().toISOString();
                onChange({
                  ...draft,
                  hosting: {
                    ...draft.hosting,
                    hostedAtIso: nextStart,
                    durationDays: hosting.durationDays,
                    expiresAtIso: addDaysIso(nextStart, hosting.durationDays),
                    autoResetEnabled: hosting.autoResetEnabled,
                  },
                });
              }}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-tabular text-sm"
            />
          </div>
          <div>
            <label htmlFor="hosting-duration-days" className="block text-xs font-medium text-stone-700">
              Hosting Duration (Days)
            </label>
            <input
              id="hosting-duration-days"
              type="number"
              min={1}
              max={365}
              value={hosting.durationDays}
              onChange={(e) => {
                const nextDays = Math.min(365, Math.max(1, Number(e.target.value) || DEFAULT_HOSTING_DAYS));
                onChange({
                  ...draft,
                  hosting: {
                    ...draft.hosting,
                    hostedAtIso: hosting.hostedAtIso,
                    durationDays: nextDays,
                    expiresAtIso: addDaysIso(hosting.hostedAtIso, nextDays),
                    autoResetEnabled: hosting.autoResetEnabled,
                  },
                });
              }}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-tabular text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3.5 text-xs">
          <div className="space-y-1">
            <p className="text-stone-700">
              Expires on:{' '}
              <span className="font-mono-tabular font-semibold text-stone-900">
                {toDateInputValue(hosting.expiresAtIso)}
              </span>
            </p>
            <label className="flex items-center gap-2 font-medium text-stone-800">
              <input
                type="checkbox"
                checked={hosting.autoResetEnabled}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    hosting: {
                      ...draft.hosting,
                      hostedAtIso: hosting.hostedAtIso,
                      durationDays: hosting.durationDays,
                      expiresAtIso: hosting.expiresAtIso,
                      autoResetEnabled: e.target.checked,
                    },
                  })
                }
                className="accent-[#7E1D1B]"
              />
              <span>Auto-reset to default template values after expiry</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const nowIso = new Date().toISOString();
                onChange({
                  ...draft,
                  hosting: {
                    ...draft.hosting,
                    hostedAtIso: nowIso,
                    durationDays: DEFAULT_HOSTING_DAYS,
                    expiresAtIso: addDaysIso(nowIso, DEFAULT_HOSTING_DAYS),
                    autoResetEnabled: true,
                  },
                });
              }}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-100"
            >
              Renew +45 Days
            </button>

            {onResetToDefaults && !confirmingReset && (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset to Default Now</span>
              </button>
            )}

            {onResetToDefaults && confirmingReset && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={async () => {
                    setResetting(true);
                    try {
                      await onResetToDefaults();
                    } finally {
                      setResetting(false);
                      setConfirmingReset(false);
                    }
                  }}
                  className="rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                >
                  {resetting ? 'Resetting...' : 'Confirm Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-medium text-stone-700 hover:bg-stone-100"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
        {hosting.lastResetAtIso && (
          <p className="text-[11px] text-stone-500">
            Last reset to defaults on {toDateInputValue(hosting.lastResetAtIso)}.
          </p>
        )}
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
