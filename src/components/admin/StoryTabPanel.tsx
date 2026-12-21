import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { Invitation, StoryChapter } from '../../types/invitation';

interface StoryTabPanelProps {
  draft: Invitation;
  onChange: (next: Invitation) => void;
}

export function StoryTabPanel({ draft, onChange }: StoryTabPanelProps) {
  const handleAddChapter = () => {
    const ch: StoryChapter = {
      id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      year: String(new Date().getFullYear()),
      title: { en: 'A New Milestone', ne: '' },
      body: { en: '', ne: '' },
    };
    onChange({
      ...draft,
      story: { ...draft.story, chapters: [...draft.story.chapters, ch] },
    });
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= draft.story.chapters.length) return;
    const copy = [...draft.story.chapters];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange({ ...draft, story: { ...draft.story, chapters: copy } });
  };

  return (
    <div className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
          <input
            type="checkbox"
            checked={draft.story.enabled}
            onChange={(e) =>
              onChange({ ...draft, story: { ...draft.story, enabled: e.target.checked } })
            }
            className="accent-[#7E1D1B]"
          />
          <span>Show Couple Story Section</span>
        </label>

        <button
          type="button"
          onClick={handleAddChapter}
          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-stone-800"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Chapter</span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-stone-700">Story Heading (English)</label>
          <input
            value={draft.story.title.en}
            onChange={(e) =>
              onChange({
                ...draft,
                story: { ...draft.story, title: { ...draft.story.title, en: e.target.value } },
              })
            }
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-stone-700">Story Heading (नेपाली)</label>
          <input
            value={draft.story.title.ne}
            onChange={(e) =>
              onChange({
                ...draft,
                story: { ...draft.story, title: { ...draft.story.title, ne: e.target.value } },
              })
            }
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
          />
        </div>
      </div>

      <div className="space-y-4">
        {draft.story.chapters.length === 0 ? (
          <div className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-xs text-stone-500">
            No story chapters yet. Click Add Chapter to begin.
          </div>
        ) : (
          draft.story.chapters.map((ch, idx) => (
            <div key={ch.id} className="space-y-3 rounded-lg border border-stone-200 p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-semibold text-stone-500">
                  CHAPTER 0{idx + 1}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    aria-label="Move chapter up"
                    className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    aria-label="Move chapter down"
                    className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...draft,
                        story: {
                          ...draft.story,
                          chapters: draft.story.chapters.filter((item) => item.id !== ch.id),
                        },
                      })
                    }
                    aria-label="Delete chapter"
                    className="rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  aria-label="Chapter year or place"
                  placeholder="Year · Place"
                  value={ch.year}
                  onChange={(e) => {
                    const next = [...draft.story.chapters];
                    next[idx] = { ...ch, year: e.target.value };
                    onChange({ ...draft, story: { ...draft.story, chapters: next } });
                  }}
                  className="rounded-md border border-stone-300 px-3 py-2 text-xs"
                />
                <input
                  aria-label="Chapter title English"
                  placeholder="Title (English)"
                  value={ch.title.en}
                  onChange={(e) => {
                    const next = [...draft.story.chapters];
                    next[idx] = { ...ch, title: { ...ch.title, en: e.target.value } };
                    onChange({ ...draft, story: { ...draft.story, chapters: next } });
                  }}
                  className="rounded-md border border-stone-300 px-3 py-2 text-xs"
                />
                <input
                  aria-label="Chapter title Nepali"
                  placeholder="शीर्षक (नेपाली)"
                  value={ch.title.ne}
                  onChange={(e) => {
                    const next = [...draft.story.chapters];
                    next[idx] = { ...ch, title: { ...ch.title, ne: e.target.value } };
                    onChange({ ...draft, story: { ...draft.story, chapters: next } });
                  }}
                  className="rounded-md border border-stone-300 px-3 py-2 font-devanagari text-xs"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <textarea
                  rows={2}
                  aria-label="Chapter body English"
                  placeholder="Story text (English)"
                  value={ch.body.en}
                  onChange={(e) => {
                    const next = [...draft.story.chapters];
                    next[idx] = { ...ch, body: { ...ch.body, en: e.target.value } };
                    onChange({ ...draft, story: { ...draft.story, chapters: next } });
                  }}
                  className="rounded-md border border-stone-300 px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  aria-label="Chapter body Nepali"
                  placeholder="कथा (नेपाली)"
                  value={ch.body.ne}
                  onChange={(e) => {
                    const next = [...draft.story.chapters];
                    next[idx] = { ...ch, body: { ...ch.body, ne: e.target.value } };
                    onChange({ ...draft, story: { ...draft.story, chapters: next } });
                  }}
                  className="rounded-md border border-stone-300 px-3 py-2 font-devanagari text-xs"
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
