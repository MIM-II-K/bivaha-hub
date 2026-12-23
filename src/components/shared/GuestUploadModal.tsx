import { useEffect, useRef, useState } from 'react';
import { Check, Download, FileText, Film, Images, Music, Trash2, Upload, X } from 'lucide-react';
import {
  createGuestUploadRecord,
  deleteGuestUploadAsAdmin,
  listGuestUploads,
  updateGuestUploadAsAdmin,
  type UploadedMediaResult,
} from '../../services/mediaUpload';
import type { ActiveLanguage, GalleryItem, Invitation } from '../../types/invitation';
import {
  formatFileSize,
  isAudioUpload,
  isBrowserRenderableImageUrl,
  type GuestUploadItem,
  type UploadPlacement,
} from '../../utils/mediaValidation';
import {
  UPLOAD_PLACEMENT_LABELS,
  VISUAL_PLACEMENT_OPTIONS,
} from '../../utils/mediaPlacement';
import { AccessibleLightbox } from './AccessibleLightbox';
import { ImageWithFallback } from './ImageWithFallback';
import { MediaDropzone } from './MediaDropzone';

interface GuestUploadModalProps {
  invitation: Invitation;
  open: boolean;
  onClose: () => void;
  onUploaded?: (item: GuestUploadItem) => void;
  onUploadUpdated?: (item: GuestUploadItem) => void;
  onUploadDeleted?: (uploadId: string) => void;
  defaultUploaderName?: string;
  activeLanguage: ActiveLanguage;
  canManage?: boolean;
}

function fileBadgeLabel(item: GuestUploadItem): string {
  const fromUrl = item.url.split(/[?#]/)[0].split('.').pop();
  const ext = (fromUrl || 'FILE').toUpperCase();
  return ext.length <= 5 ? ext : 'FILE';
}

export function GuestUploadModal({
  invitation,
  open,
  onClose,
  onUploaded,
  onUploadUpdated,
  onUploadDeleted,
  defaultUploaderName = 'The Couple',
  activeLanguage,
  canManage = false,
}: GuestUploadModalProps) {
  const [tab, setTab] = useState<'upload' | 'music' | 'moments'>('upload');
  const [selectedPlacement, setSelectedPlacement] =
    useState<Exclude<UploadPlacement, 'music' | 'file'>>('gallery');
  const [uploaderName, setUploaderName] = useState(defaultUploaderName);
  const [caption, setCaption] = useState('');
  const [musicTitle, setMusicTitle] = useState('');
  const [musicArtist, setMusicArtist] = useState(defaultUploaderName);
  const [uploads, setUploads] = useState<GuestUploadItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastSavedCount, setLastSavedCount] = useState(0);
  const [lastSavedPlacement, setLastSavedPlacement] = useState<UploadPlacement | null>(null);
  const [lastMusicTitle, setLastMusicTitle] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setUploaderName(defaultUploaderName);
    setMusicArtist(defaultUploaderName);
  }, [defaultUploaderName]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setLastSavedCount(0);
    setLastSavedPlacement(null);
    setLastMusicTitle(null);
    setLoadingList(true);
    listGuestUploads(invitation.id, canManage)
      .then(setUploads)
      .catch(() => setUploads([]))
      .finally(() => setLoadingList(false));
  }, [open, invitation.id, canManage]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && lightboxIndex === null) onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, lightboxIndex]);

  if (!open) return null;

  const handleUploaded = async (result: UploadedMediaResult, mode: 'general' | 'music' = 'general') => {
    setError(null);
    try {
      const isMusic = mode === 'music' || isAudioUpload(result.mimeType, result.url, result.originalName);
      const effectivePlacement: UploadPlacement = isMusic
        ? 'music'
        : result.mediaType === 'file'
          ? 'file'
          : selectedPlacement;
      const cleanName = result.originalName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      const saved = await createGuestUploadRecord(invitation.id, {
        url: result.url,
        mediaType: result.mediaType,
        mimeType: result.mimeType,
        originalName: result.originalName,
        sizeBytes: result.sizeBytes,
        uploaderName:
          (mode === 'music' ? musicArtist : uploaderName).trim() || defaultUploaderName || 'The Couple',
        captionEn:
          mode === 'music'
            ? musicTitle.trim() || cleanName || 'Wedding Song'
            : caption.trim(),
        captionNe: '',
        placement: effectivePlacement,
      });
      setUploads((prev) => [saved, ...prev]);
      setLastSavedCount((c) => c + 1);
      setLastSavedPlacement(effectivePlacement);
      if (isMusic) {
        setLastMusicTitle(saved.caption.en || cleanName || 'Wedding Song');
      }
      onUploaded?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save uploaded file.');
    }
  };

  const handleChangePlacement = async (item: GuestUploadItem, nextPlacement: UploadPlacement) => {
    setError(null);
    setBusyId(item.id);
    try {
      const updated = await updateGuestUploadAsAdmin(invitation.id, item.id, {
        placement: nextPlacement,
      });
      setUploads((prev) => prev.map((u) => (u.id === item.id ? updated : u)));
      onUploadUpdated?.(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update placement.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUpload = async (item: GuestUploadItem) => {
    setError(null);
    setBusyId(item.id);
    try {
      await deleteGuestUploadAsAdmin(invitation.id, item.id);
      setUploads((prev) => prev.filter((u) => u.id !== item.id));
      onUploadDeleted?.(item.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete file.');
    } finally {
      setBusyId(null);
    }
  };

  // Only browser-renderable photos & videos participate in the fullscreen lightbox
  const previewableUploads = uploads.filter(
    (u) =>
      u.mediaType === 'video' ||
      (u.mediaType === 'image' && isBrowserRenderableImageUrl(u.url)),
  );

  const lightboxItems: GalleryItem[] = previewableUploads.map((u) => ({
    id: u.id,
    invitationId: u.invitationId,
    url: u.url,
    mediaType: u.mediaType === 'video' ? 'video' : 'image',
    caption: {
      en: [u.caption.en || u.originalName || '', u.uploaderName ? `Shared by ${u.uploaderName}` : '']
        .filter(Boolean)
        .join(' — '),
      ne: u.caption.ne,
    },
    sortOrder: u.sortOrder,
  }));

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Upload photos, videos, and files"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-xl border border-stone-200 bg-white text-stone-900 shadow-2xl pb-[env(safe-area-inset-bottom)] sm:pb-0"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Mobile sheet grab handle */}
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-stone-300 sm:hidden" aria-hidden="true" />

          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 sm:px-6 py-3.5 sm:py-4">
            <div className="min-w-0">
              <h3 className="font-cormorant text-2xl font-semibold leading-tight text-stone-900">
                Upload Photos, Videos &amp; Music
              </h3>
              <p className="mt-0.5 text-xs text-stone-500">
                {invitation.couple.partner1.en} &amp; {invitation.couple.partner2.en} — Only you and the admin can upload or edit media. Guests can only view &amp; RSVP.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close upload modal"
              className="inline-flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl sm:rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 border-b border-stone-200 bg-stone-50 px-4 sm:px-6 py-2.5">
            <button
              type="button"
              onClick={() => setTab('upload')}
              className={`inline-flex min-h-[42px] sm:min-h-0 items-center justify-center gap-1.5 rounded-lg sm:rounded-md px-2 sm:px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                tab === 'upload'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              <Upload className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Media</span>
              <span className="hidden sm:inline">Upload Media</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('music')}
              className={`inline-flex min-h-[42px] sm:min-h-0 items-center justify-center gap-1.5 rounded-lg sm:rounded-md px-2 sm:px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                tab === 'music'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              <Music className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Music</span>
              <span className="hidden sm:inline">Upload Music</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('moments')}
              className={`inline-flex min-h-[42px] sm:min-h-0 items-center justify-center gap-1.5 rounded-lg sm:rounded-md px-2 sm:px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                tab === 'moments'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              <Images className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Shared ({uploads.length})</span>
              <span className="hidden sm:inline">Shared Moments ({uploads.length})</span>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
            {tab === 'upload' ? (
              <div className="space-y-3 sm:space-y-4">
                <div className="grid gap-2.5 sm:gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="guest-upload-name" className="block text-xs font-medium text-stone-700">
                      Your Name (optional)
                    </label>
                    <input
                      id="guest-upload-name"
                      type="text"
                      value={uploaderName}
                      onChange={(e) => setUploaderName(e.target.value)}
                      placeholder="e.g., Shrestha Family"
                      className="mt-1 min-h-[42px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-1.5 sm:py-2 text-base sm:text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="guest-upload-caption" className="block text-xs font-medium text-stone-700">
                      Caption or Blessing (optional)
                    </label>
                    <input
                      id="guest-upload-caption"
                      type="text"
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="e.g., Best wishes from Patan!"
                      className="mt-1 min-h-[42px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-1.5 sm:py-2 text-base sm:text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Section / Placement Picker */}
                <fieldset className="space-y-1.5 sm:space-y-2">
                  <legend className="block text-xs font-semibold text-stone-800">
                    Where should this photo or video go?
                  </legend>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {VISUAL_PLACEMENT_OPTIONS.map((option, idx) => {
                      const active = selectedPlacement === option.id;
                      const isLastOdd =
                        idx === VISUAL_PLACEMENT_OPTIONS.length - 1 &&
                        VISUAL_PLACEMENT_OPTIONS.length % 2 === 1;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setSelectedPlacement(option.id)}
                          aria-pressed={active}
                          className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-1.5 sm:py-2 text-left transition active:scale-[0.98] ${
                            isLastOdd ? 'col-span-2 sm:col-span-1' : ''
                          } ${
                            active
                              ? 'border-[#7E1D1B] bg-[#FAF3EB] text-[#5C1513] ring-1 ring-[#7E1D1B]/30'
                              : 'border-stone-200 bg-white text-stone-800 hover:border-stone-400 hover:bg-stone-50'
                          }`}
                        >
                          <span className="flex w-full items-center justify-between gap-1 text-xs font-semibold">
                            <span>{option.label}</span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#7E1D1B]" />}
                          </span>
                          <span className="mt-0.5 text-[10.5px] leading-tight text-stone-500">
                            {option.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <MediaDropzone
                  invitationId={invitation.id}
                  allowVideo
                  allowAnyFile
                  multiple
                  onUploaded={(res) => handleUploaded(res, 'general')}
                  label={`Tap to upload to ${UPLOAD_PLACEMENT_LABELS[selectedPlacement]}, or drag & drop here`}
                  hint="Accepts all file formats — photos, videos, audio, PDFs & documents (up to 50 MB)"
                />

                {error && (
                  <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    {error}
                  </p>
                )}

                {lastSavedCount > 0 && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Check className="h-4 w-4 text-emerald-700" />
                      {lastSavedCount} {lastSavedCount === 1 ? 'file' : 'files'} uploaded to{' '}
                      <strong>
                        {UPLOAD_PLACEMENT_LABELS[lastSavedPlacement ?? selectedPlacement]}
                      </strong>{' '}
                      — now live on the invitation!
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('moments')}
                      className="font-semibold underline underline-offset-2"
                    >
                      View Shared Moments
                    </button>
                  </div>
                )}
              </div>
            ) : tab === 'music' ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
                  Upload your own wedding song (MP3, M4A, WAV, OGG, AAC, FLAC, or WebM audio up to 50 MB). Once uploaded, press <strong>Play Music</strong> on the invitation page to listen live.
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="guest-music-title" className="block text-xs font-medium text-stone-700">
                      Song Title (optional)
                    </label>
                    <input
                      id="guest-music-title"
                      type="text"
                      value={musicTitle}
                      onChange={(e) => setMusicTitle(e.target.value)}
                      placeholder="e.g., Mangal Dhun or First Dance"
                      className="mt-1 min-h-[44px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-2 text-base sm:text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="guest-music-artist" className="block text-xs font-medium text-stone-700">
                      Artist or Your Name (optional)
                    </label>
                    <input
                      id="guest-music-artist"
                      type="text"
                      value={musicArtist}
                      onChange={(e) => setMusicArtist(e.target.value)}
                      placeholder="e.g., Aarav & Prisha"
                      className="mt-1 min-h-[44px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-2 text-base sm:text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                </div>

                <MediaDropzone
                  invitationId={invitation.id}
                  allowVideo={false}
                  allowAnyFile
                  acceptOverride="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.weba"
                  multiple={false}
                  onUploaded={(res) => handleUploaded(res, 'music')}
                  label="Tap to choose your wedding song, or drag & drop an audio file here"
                  hint="Supports MP3, M4A, WAV, OGG, AAC, FLAC & WebM audio (up to 50 MB)"
                />

                {error && (
                  <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    {error}
                  </p>
                )}

                {lastMusicTitle && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Check className="h-4 w-4 text-emerald-700" />
                      &ldquo;{lastMusicTitle}&rdquo; is ready! Tap Play Music on the invitation page to hear your song.
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('moments')}
                      className="font-semibold underline underline-offset-2"
                    >
                      Preview in Shared Moments
                    </button>
                  </div>
                )}
              </div>
            ) : loadingList ? (
              <div className="py-12 text-center text-xs text-stone-500">
                Loading shared files &amp; moments...
              </div>
            ) : uploads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 p-10 text-center">
                <p className="text-sm font-medium text-stone-700">No shared files yet</p>
                <p className="mt-1 text-xs text-stone-500">
                  Be the first to share a photo, video, or file for the couple!
                </p>
                <button
                  type="button"
                  onClick={() => setTab('upload')}
                  className="mt-4 rounded-lg bg-[#7E1D1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#641513]"
                >
                  Upload File
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {uploads.map((item) => {
                  const isAudio = isAudioUpload(item.mimeType, item.url, item.originalName);
                  const isPreviewable =
                    item.mediaType === 'video' ||
                    (item.mediaType === 'image' && isBrowserRenderableImageUrl(item.url));
                  const previewIdx = previewableUploads.findIndex((p) => p.id === item.id);
                  const downloadHref = item.url.startsWith('/uploads/')
                    ? `${item.url}?download=1`
                    : item.url;

                  if (isAudio) {
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between overflow-hidden rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-left"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7E1D1B] text-white">
                            <Music className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-stone-900">
                              {item.caption.en || item.originalName || 'Wedding Song'}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-stone-500">
                              By {item.uploaderName} · {formatFileSize(item.sizeBytes)}
                            </p>
                          </div>
                        </div>
                        <audio
                          controls
                          preload="metadata"
                          src={item.url}
                          aria-label={`Preview ${item.caption.en || item.originalName || 'wedding song'}`}
                          className="mt-3 w-full h-8"
                        />
                        <a
                          href={downloadHref}
                          download={item.originalName || true}
                          className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-stone-600 hover:text-stone-900"
                        >
                          <Download className="h-3 w-3" /> Download audio
                        </a>
                      </div>
                    );
                  }

                  if (!isPreviewable) {
                    return (
                      <a
                        key={item.id}
                        href={downloadHref}
                        download={item.originalName || true}
                        className="group flex flex-col overflow-hidden rounded-lg border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400"
                      >
                        <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-stone-100 p-4 text-stone-700">
                          <FileText className="h-8 w-8 text-[#7E1D1B]" />
                          <span className="rounded bg-stone-900 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white">
                            {fileBadgeLabel(item)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-500 group-hover:text-stone-900">
                            <Download className="h-3 w-3" /> Download ({formatFileSize(item.sizeBytes)})
                          </span>
                        </div>
                        <div className="p-2.5">
                          <p className="truncate text-xs font-semibold text-stone-900">
                            {item.caption.en || item.originalName || item.uploaderName}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-stone-500">
                            By {item.uploaderName}
                          </p>
                        </div>
                      </a>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="group overflow-hidden rounded-lg border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(previewIdx >= 0 ? previewIdx : 0)}
                        className="relative block aspect-[4/3] w-full overflow-hidden bg-stone-900 text-left"
                      >
                        {item.mediaType === 'video' ? (
                          <>
                            <video
                              src={item.url}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                              <Film className="h-3 w-3" /> Video
                            </span>
                          </>
                        ) : (
                          <ImageWithFallback
                            src={item.url}
                            alt={item.caption.en || item.originalName || `Uploaded by ${item.uploaderName}`}
                            fallbackLabel={item.originalName || 'Preview unavailable'}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        )}
                        <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                          {UPLOAD_PLACEMENT_LABELS[item.placement ?? 'gallery']}
                        </span>
                      </button>
                      <div className="space-y-2 p-2.5">
                        <div>
                          <p className="truncate text-xs font-semibold text-stone-900">
                            {item.caption.en || item.originalName || item.uploaderName}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-stone-500">
                            By {item.uploaderName}
                          </p>
                        </div>
                        {canManage && (
                          <div className="flex items-center justify-between gap-2 border-t border-stone-200/80 pt-2">
                            <select
                              aria-label={`Change section for ${item.originalName || item.uploaderName}`}
                              disabled={busyId === item.id}
                              value={item.placement ?? 'gallery'}
                              onChange={(e) =>
                                handleChangePlacement(item, e.target.value as UploadPlacement)
                              }
                              className="min-w-0 flex-1 rounded border border-[#7E1D1B]/30 bg-[#FAF3EB] px-2 py-1 text-[11px] font-medium text-[#5C1513]"
                            >
                              <option value="hero">{UPLOAD_PLACEMENT_LABELS.hero}</option>
                              <option value="secondary">{UPLOAD_PLACEMENT_LABELS.secondary}</option>
                              <option value="gallery">{UPLOAD_PLACEMENT_LABELS.gallery}</option>
                              <option value="story">{UPLOAD_PLACEMENT_LABELS.story}</option>
                              <option value="events">{UPLOAD_PLACEMENT_LABELS.events}</option>
                            </select>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleDeleteUpload(item)}
                              aria-label={`Delete ${item.originalName || item.uploaderName}`}
                              className="inline-flex shrink-0 items-center justify-center rounded border border-rose-200 bg-white p-1.5 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <AccessibleLightbox
        items={lightboxItems}
        activeIndex={lightboxIndex}
        activeLanguage={activeLanguage}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(next) => setLightboxIndex(next)}
      />
    </>
  );
}
