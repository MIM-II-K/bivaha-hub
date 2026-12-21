import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Loader2,
  Music,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { SHOWCASE_INVITATIONS, THEME_DESCRIPTORS } from '../../data/showcaseCatalog';
import {
  createGuestUploadRecord,
  deleteGuestUploadAsAdmin,
  listGuestUploads,
  updateGuestUploadAsAdmin,
  uploadMediaFile,
} from '../../services/mediaUpload';
import { saveInvitationToFirestore } from '../../services/repository';
import type { Invitation } from '../../types/invitation';
import {
  deriveAudioTitle,
  filterAudioUploads,
  isTrackActiveOnInvitation,
  isValidAudioUrlInput,
} from '../../utils/audioCatalog';
import { formatFileSize, type GuestUploadItem } from '../../utils/mediaValidation';
import { mergeInvitationsWithShowcase } from '../../utils/showcaseAssets';

interface SiteAudioManagerProps {
  invitations: Invitation[];
  currentUserUid: string;
  onInvitationSaved: (saved: Invitation) => void;
  onOpenPage: (slug: string) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export function SiteAudioManager({
  invitations,
  currentUserUid,
  onInvitationSaved,
  onOpenPage,
  onNotify,
  onError,
}: SiteAudioManagerProps) {
  const allPages = useMemo(
    () => mergeInvitationsWithShowcase(invitations, SHOWCASE_INVITATIONS),
    [invitations],
  );

  const [selectedSlug, setSelectedSlug] = useState<string>(allPages[0]?.slug ?? '');
  const selectedInv = useMemo(
    () => allPages.find((p) => p.slug === selectedSlug) ?? allPages[0] ?? null,
    [allPages, selectedSlug],
  );

  const [musicDraft, setMusicDraft] = useState<Invitation['music']>({
    enabled: true,
    title: '',
    artist: '',
    mode: 'synthesized-chime',
    audioUrl: '',
  });
  const [tracks, setTracks] = useState<GuestUploadItem[]>([]);
  const [loadingTracks, setLoadingTracks] = useState(false);
  const [savingMusic, setSavingMusic] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add External Audio URL form (Create)
  const [showAddUrl, setShowAddUrl] = useState(false);
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackArtist, setNewTrackArtist] = useState('');
  const [newTrackUrl, setNewTrackUrl] = useState('');
  const [addingUrl, setAddingUrl] = useState(false);

  useEffect(() => {
    if (!selectedInv) return;
    setMusicDraft({
      enabled: selectedInv.music.enabled,
      title: selectedInv.music.title,
      artist: selectedInv.music.artist,
      mode: selectedInv.music.mode,
      audioUrl: selectedInv.music.audioUrl ?? '',
    });
    setConfirmDeleteId(null);
  }, [selectedInv?.id, selectedInv?.slug, selectedInv?.music]);

  const loadTracks = async (invitationId: string) => {
    setLoadingTracks(true);
    try {
      const items = await listGuestUploads(invitationId, true);
      setTracks(filterAudioUploads(items));
    } catch (err) {
      setTracks([]);
      onError(err instanceof Error ? err.message : 'Could not load audio tracks.');
    } finally {
      setLoadingTracks(false);
    }
  };

  useEffect(() => {
    if (!selectedInv) return;
    loadTracks(selectedInv.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedInv?.id]);

  const persistMusic = async (nextMusic: Invitation['music'], message: string) => {
    if (!selectedInv) return;
    setSavingMusic(true);
    try {
      const updated: Invitation = {
        ...selectedInv,
        ownerId:
          selectedInv.ownerId && selectedInv.ownerId !== 'showcase'
            ? selectedInv.ownerId
            : currentUserUid,
        music: {
          ...nextMusic,
          audioUrl: nextMusic.mode === 'external-url' ? nextMusic.audioUrl?.trim() || '' : '',
        },
        updatedAt: new Date().toISOString(),
      };
      await saveInvitationToFirestore(updated);
      setMusicDraft(updated.music);
      onInvitationSaved(updated);
      onNotify(message);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save music settings.');
    } finally {
      setSavingMusic(false);
    }
  };

  const handleUploadNewTrack = async (file: File, setActiveImmediately: boolean) => {
    if (!selectedInv) return;
    setUploadingFile(true);
    try {
      const uploaded = await uploadMediaFile(file, {
        allowVideo: false,
        allowAnyFile: true,
      });
      const title = deriveAudioTitle(uploaded.originalName, uploaded.url);
      const saved = await createGuestUploadRecord(selectedInv.id, {
        url: uploaded.url,
        mediaType: uploaded.mediaType,
        mimeType: uploaded.mimeType,
        originalName: uploaded.originalName,
        sizeBytes: uploaded.sizeBytes,
        uploaderName: 'Admin',
        captionEn: title,
        captionNe: '',
      });
      setTracks((prev) => [saved, ...prev]);

      if (setActiveImmediately) {
        await persistMusic(
          {
            enabled: true,
            mode: 'external-url',
            audioUrl: saved.url,
            title,
            artist: 'Admin',
          },
          `Uploaded "${title}" and set it as the active page song.`,
        );
      } else {
        onNotify(`Uploaded "${title}" to the audio library.`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Audio upload failed.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddExternalUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInv) return;
    const trimmedUrl = newTrackUrl.trim();
    if (!isValidAudioUrlInput(trimmedUrl)) {
      onError('Enter a valid https:// audio URL or /uploads/ path.');
      return;
    }

    setAddingUrl(true);
    try {
      const title = newTrackTitle.trim() || deriveAudioTitle('', trimmedUrl);
      const artist = newTrackArtist.trim() || 'Admin';
      const saved = await createGuestUploadRecord(selectedInv.id, {
        url: trimmedUrl,
        mediaType: 'file',
        mimeType: 'audio/mpeg',
        originalName: trimmedUrl.split(/[?#]/)[0].split('/').pop() || `${title}.mp3`,
        sizeBytes: 0,
        uploaderName: artist,
        captionEn: title,
        captionNe: '',
      });
      setTracks((prev) => [saved, ...prev]);
      setNewTrackTitle('');
      setNewTrackArtist('');
      setNewTrackUrl('');
      setShowAddUrl(false);
      onNotify(`Added "${title}" to the audio library.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not add audio track.');
    } finally {
      setAddingUrl(false);
    }
  };

  const handleUpdateTrack = async (
    item: GuestUploadItem,
    patch: Partial<Pick<GuestUploadItem, 'uploaderName' | 'caption' | 'status'>>,
  ) => {
    if (!selectedInv) return;
    setBusyId(item.id);
    try {
      const updated = await updateGuestUploadAsAdmin(selectedInv.id, item.id, patch);
      setTracks((prev) => prev.map((t) => (t.id === item.id ? updated : t)));
      onNotify('Audio track updated.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update audio track.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReplaceTrackFile = async (item: GuestUploadItem, file: File) => {
    if (!selectedInv) return;
    setBusyId(item.id);
    try {
      const wasActive = isTrackActiveOnInvitation(item.url, selectedInv.music);
      const uploaded = await uploadMediaFile(file, {
        allowVideo: false,
        allowAnyFile: true,
      });
      const updated = await updateGuestUploadAsAdmin(selectedInv.id, item.id, {
        url: uploaded.url,
        mediaType: uploaded.mediaType,
        mimeType: uploaded.mimeType,
        originalName: uploaded.originalName,
        sizeBytes: uploaded.sizeBytes,
      });
      setTracks((prev) => prev.map((t) => (t.id === item.id ? updated : t)));

      if (wasActive) {
        await persistMusic(
          {
            ...selectedInv.music,
            enabled: true,
            mode: 'external-url',
            audioUrl: updated.url,
          },
          'Audio file replaced and updated on the live page.',
        );
      } else {
        onNotify('Audio file replaced.');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not replace audio file.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTrack = async (item: GuestUploadItem) => {
    if (!selectedInv) return;
    setBusyId(item.id);
    try {
      const wasActive = isTrackActiveOnInvitation(item.url, selectedInv.music);
      await deleteGuestUploadAsAdmin(selectedInv.id, item.id);
      setTracks((prev) => prev.filter((t) => t.id !== item.id));
      setConfirmDeleteId(null);

      if (wasActive) {
        await persistMusic(
          {
            enabled: selectedInv.music.enabled,
            title: 'Ambient Chime',
            artist: 'Atelier',
            mode: 'synthesized-chime',
            audioUrl: '',
          },
          'Audio track deleted and active page music reverted to the default chime.',
        );
      } else {
        onNotify('Audio track deleted.');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete audio track.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetToChime = async () => {
    await persistMusic(
      {
        enabled: true,
        title: 'Bansuri & Tanpura Chime',
        artist: 'Atelier',
        mode: 'synthesized-chime',
        audioUrl: '',
      },
      'Reset page music to the built-in ambient chime.',
    );
  };

  if (!selectedInv) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-600">
        No invitations available yet.
      </div>
    );
  }

  const theme = THEME_DESCRIPTORS.find((t) => t.id === selectedInv.themeId);

  return (
    <div className="grid gap-6 lg:grid-cols-[290px_1fr]">
      {/* Left Sidebar: Select Page */}
      <aside className="space-y-2 rounded-xl border border-stone-200 bg-white p-4 h-fit">
        <div className="px-1 pb-2 border-b border-stone-100">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Select Page ({allPages.length})
          </h2>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Manage active music and uploaded audio tracks for every invitation page.
          </p>
        </div>
        <div className="space-y-1.5 pt-1">
          {allPages.map((inv) => {
            const isSelected = inv.slug === selectedInv.slug;
            const hasCustomAudio =
              inv.music.mode === 'external-url' && Boolean(inv.music.audioUrl?.trim());
            return (
              <button
                key={inv.slug}
                type="button"
                onClick={() => setSelectedSlug(inv.slug)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  isSelected
                    ? 'border-[#7E1D1B] bg-[#FAF3EB]'
                    : 'border-stone-200 bg-white hover:bg-stone-50'
                }`}
              >
                <p className="truncate text-sm font-semibold text-stone-900">
                  {inv.couple.partner1.en} &amp; {inv.couple.partner2.en}
                </p>
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-stone-500">/{inv.slug}</span>
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      !inv.music.enabled
                        ? 'bg-stone-100 text-stone-500'
                        : hasCustomAudio
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {!inv.music.enabled ? 'Muted' : hasCustomAudio ? 'Custom' : 'Chime'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Audio CRUD Panel */}
      <div className="space-y-6">
        {/* Active Page Music Settings (Read / Update / Reset) */}
        <section className="rounded-xl border border-stone-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <h2 className="font-cormorant text-2xl font-semibold text-stone-900">
                {selectedInv.couple.partner1.en} &amp; {selectedInv.couple.partner2.en} — Audio
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                {theme?.name ?? selectedInv.themeId} · /{selectedInv.slug}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenPage(selectedInv.slug)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Page</span>
              </button>
              <button
                type="button"
                disabled={savingMusic}
                onClick={() => persistMusic(musicDraft, 'Active page music saved.')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7E1D1B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#641513] disabled:opacity-60"
              >
                {savingMusic ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save Active Track</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
              <input
                type="checkbox"
                checked={musicDraft.enabled}
                onChange={(e) => setMusicDraft({ ...musicDraft, enabled: e.target.checked })}
                className="accent-[#7E1D1B]"
              />
              <span>Enable Music Player &amp; Music-Synced Auto-Scroll</span>
            </label>
            {musicDraft.mode === 'external-url' && (
              <button
                type="button"
                disabled={savingMusic}
                onClick={handleResetToChime}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset to Default Chime</span>
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="audio-active-title" className="block text-xs font-medium text-stone-700">
                Active Track Title
              </label>
              <input
                id="audio-active-title"
                value={musicDraft.title}
                onChange={(e) => setMusicDraft({ ...musicDraft, title: e.target.value })}
                placeholder="e.g., Mangal Dhun"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="audio-active-artist" className="block text-xs font-medium text-stone-700">
                Artist / Ensemble
              </label>
              <input
                id="audio-active-artist"
                value={musicDraft.artist}
                onChange={(e) => setMusicDraft({ ...musicDraft, artist: e.target.value })}
                placeholder="e.g., Aarav & Prisha"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="audio-active-mode" className="block text-xs font-medium text-stone-700">
                Playback Mode
              </label>
              <select
                id="audio-active-mode"
                value={musicDraft.mode}
                onChange={(e) =>
                  setMusicDraft({
                    ...musicDraft,
                    mode: e.target.value as 'synthesized-chime' | 'external-url',
                  })
                }
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              >
                <option value="synthesized-chime">Built-in Ambient Chime</option>
                <option value="external-url">Custom Audio File / URL</option>
              </select>
            </div>
            {musicDraft.mode === 'external-url' && (
              <div>
                <label htmlFor="audio-active-url" className="block text-xs font-medium text-stone-700">
                  Active Audio URL
                </label>
                <input
                  id="audio-active-url"
                  value={musicDraft.audioUrl ?? ''}
                  onChange={(e) => setMusicDraft({ ...musicDraft, audioUrl: e.target.value })}
                  placeholder="https://example.com/song.mp3 or /uploads/..."
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {musicDraft.mode === 'external-url' && musicDraft.audioUrl?.trim() && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3.5">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                <Music className="h-3.5 w-3.5 text-[#7E1D1B]" />
                <span>Now Active: {musicDraft.title || 'Custom Track'}</span>
              </p>
              <audio
                controls
                preload="metadata"
                src={musicDraft.audioUrl}
                className="w-full h-9"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 p-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800">
              {uploadingFile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploadingFile ? 'Uploading...' : 'Upload & Set Active Song'}</span>
              <input
                type="file"
                accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.weba"
                disabled={uploadingFile}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadNewTrack(file, true);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>
            <span className="text-[11px] text-stone-500">
              MP3, M4A, WAV, OGG, AAC, FLAC, or WebM audio (up to 50 MB).
            </span>
          </div>
        </section>

        {/* Uploaded Audio Library CRUD (Create / Read / Update / Delete) */}
        <section className="rounded-xl border border-stone-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Audio Library ({tracks.length})
              </h3>
              <p className="mt-0.5 text-xs text-stone-500">
                Add audio files or URLs, edit song titles/artists, change status, replace files, pick the active song, or delete tracks.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#7E1D1B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#641513]">
                <Plus className="h-3.5 w-3.5" />
                <span>Add Audio File</span>
                <input
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.weba"
                  disabled={uploadingFile}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadNewTrack(file, false);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowAddUrl((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Add Audio URL</span>
              </button>
              <button
                type="button"
                onClick={() => loadTracks(selectedInv.id)}
                disabled={loadingTracks}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingTracks ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {showAddUrl && (
            <form
              onSubmit={handleAddExternalUrl}
              className="grid gap-3 rounded-lg border border-stone-200 bg-stone-50 p-4 sm:grid-cols-3"
            >
              <div>
                <label htmlFor="new-audio-title" className="block text-[11px] font-medium text-stone-700">
                  Song Title
                </label>
                <input
                  id="new-audio-title"
                  value={newTrackTitle}
                  onChange={(e) => setNewTrackTitle(e.target.value)}
                  placeholder="e.g., First Dance"
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="new-audio-artist" className="block text-[11px] font-medium text-stone-700">
                  Artist
                </label>
                <input
                  id="new-audio-artist"
                  value={newTrackArtist}
                  onChange={(e) => setNewTrackArtist(e.target.value)}
                  placeholder="e.g., Band / Couple"
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="new-audio-url" className="block text-[11px] font-medium text-stone-700">
                  Audio URL (https://) *
                </label>
                <input
                  id="new-audio-url"
                  required
                  value={newTrackUrl}
                  onChange={(e) => setNewTrackUrl(e.target.value)}
                  placeholder="https://example.com/song.mp3"
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="sm:col-span-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUrl(false)}
                  className="rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingUrl}
                  className="inline-flex items-center gap-1 rounded bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{addingUrl ? 'Adding...' : 'Add Track'}</span>
                </button>
              </div>
            </form>
          )}

          {loadingTracks ? (
            <div className="py-8 text-center text-xs text-stone-500">Loading audio library...</div>
          ) : tracks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
              No uploaded audio tracks for this invitation yet. Upload an audio file or add an audio URL above.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {tracks.map((item) => {
                const active = isTrackActiveOnInvitation(item.url, selectedInv.music);
                return (
                  <div
                    key={item.id}
                    className={`space-y-3 rounded-lg border p-4 ${
                      active ? 'border-[#7E1D1B] bg-[#FAF3EB]/40' : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7E1D1B] text-white">
                          <Music className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-stone-900">
                            {item.caption.en || item.originalName || 'Wedding Song'}
                          </p>
                          <p className="truncate text-[11px] text-stone-500">
                            {item.sizeBytes > 0 ? formatFileSize(item.sizeBytes) : 'External URL'}
                          </p>
                        </div>
                      </div>
                      {active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 shrink-0">
                          <Check className="h-3 w-3" /> Active
                        </span>
                      ) : (
                        <select
                          aria-label={`Status for ${item.caption.en || item.originalName || 'audio track'}`}
                          disabled={busyId === item.id}
                          value={item.status}
                          onChange={(e) =>
                            handleUpdateTrack(item, {
                              status: e.target.value as GuestUploadItem['status'],
                            })
                          }
                          className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[11px] font-medium text-stone-800"
                        >
                          <option value="approved">Approved</option>
                          <option value="pending">Pending</option>
                          <option value="hidden">Hidden</option>
                        </select>
                      )}
                    </div>

                    <audio controls preload="metadata" src={item.url} className="w-full h-9" />

                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        aria-label="Song title"
                        value={item.caption.en}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTracks((prev) =>
                            prev.map((t) =>
                              t.id === item.id ? { ...t, caption: { ...t.caption, en: val } } : t,
                            ),
                          );
                        }}
                        onBlur={() => handleUpdateTrack(item, { caption: item.caption })}
                        placeholder="Song title"
                        className="rounded border border-stone-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        aria-label="Artist or uploader"
                        value={item.uploaderName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTracks((prev) =>
                            prev.map((t) => (t.id === item.id ? { ...t, uploaderName: val } : t)),
                          );
                        }}
                        onBlur={() => handleUpdateTrack(item, { uploaderName: item.uploaderName })}
                        placeholder="Artist / Uploader"
                        className="rounded border border-stone-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!active && (
                          <button
                            type="button"
                            disabled={busyId === item.id || savingMusic}
                            onClick={() =>
                              persistMusic(
                                {
                                  enabled: true,
                                  mode: 'external-url',
                                  audioUrl: item.url,
                                  title:
                                    item.caption.en.trim() ||
                                    deriveAudioTitle(item.originalName, item.url),
                                  artist: item.uploaderName.trim() || 'Shared Track',
                                },
                                `Set "${item.caption.en || item.originalName || 'song'}" as the active page song.`,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#7E1D1B]/30 bg-[#FAF3EB] px-2.5 py-1 text-[11px] font-semibold text-[#7E1D1B] hover:bg-[#f3e5d4]"
                          >
                            <Music className="h-3 w-3" />
                            <span>Set as Active</span>
                          </button>
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50">
                          <Upload className="h-3 w-3" />
                          <span>Replace</span>
                          <input
                            type="file"
                            accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.weba"
                            disabled={busyId === item.id}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleReplaceTrackFile(item, file);
                              e.target.value = '';
                            }}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleDeleteTrack(item)}
                            className="rounded bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Delete track ${item.caption.en || item.originalName || 'audio'}`}
                          className="rounded border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
