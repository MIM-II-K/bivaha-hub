import { useEffect, useState } from 'react';
import { ArrowUpRight, Download, FileText, Film, Image as ImageIcon, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  deleteGuestUploadAsAdmin,
  listGuestUploads,
  updateGuestUploadAsAdmin,
  uploadMediaFile,
} from '../../services/mediaUpload';
import {
  formatFileSize,
  isBrowserRenderableImageUrl,
  type GuestUploadItem,
} from '../../utils/mediaValidation';

interface GuestUploadsManagerProps {
  invitationId: string;
  onPromoteToGallery: (item: GuestUploadItem) => void;
  onSetAsHero?: (item: GuestUploadItem) => void;
  onSetAsSecondary?: (item: GuestUploadItem) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  refreshToken?: number;
}

function fileBadgeLabel(item: GuestUploadItem): string {
  const fromUrl = item.url.split(/[?#]/)[0].split('.').pop();
  const ext = (fromUrl || 'FILE').toUpperCase();
  return ext.length <= 5 ? ext : 'FILE';
}

export function GuestUploadsManager({
  invitationId,
  onPromoteToGallery,
  onSetAsHero,
  onSetAsSecondary,
  onNotify,
  onError,
  refreshToken = 0,
}: GuestUploadsManagerProps) {
  const [uploads, setUploads] = useState<GuestUploadItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const items = await listGuestUploads(invitationId, true);
      setUploads(items);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load client uploads.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationId, refreshToken]);

  const handleSaveItem = async (
    item: GuestUploadItem,
    patch: Partial<Pick<GuestUploadItem, 'uploaderName' | 'caption' | 'status'>>,
  ) => {
    setBusyId(item.id);
    try {
      const updated = await updateGuestUploadAsAdmin(invitationId, item.id, patch);
      setUploads((prev) => prev.map((u) => (u.id === item.id ? updated : u)));
      onNotify('Upload updated.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReplaceFile = async (item: GuestUploadItem, file: File) => {
    setBusyId(item.id);
    try {
      const uploaded = await uploadMediaFile(file, { allowVideo: true, allowAnyFile: true });
      const updated = await updateGuestUploadAsAdmin(invitationId, item.id, {
        url: uploaded.url,
        mediaType: uploaded.mediaType,
        mimeType: uploaded.mimeType,
        originalName: uploaded.originalName,
        sizeBytes: uploaded.sizeBytes,
      });
      setUploads((prev) => prev.map((u) => (u.id === item.id ? updated : u)));
      onNotify('File replaced.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Replace failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: GuestUploadItem) => {
    setBusyId(item.id);
    try {
      await deleteGuestUploadAsAdmin(invitationId, item.id);
      setUploads((prev) => prev.filter((u) => u.id !== item.id));
      onNotify('Client upload deleted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 border-t border-stone-200 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-stone-900">
            Client &amp; Guest Uploads ({uploads.length})
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Review, edit captions, replace with any file, approve/hide, promote photos &amp; videos to the gallery, download, or delete uploads.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {uploads.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-xs text-stone-500">
          {loading
            ? 'Loading client uploads...'
            : 'No client or guest files uploaded for this invitation yet.'}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {uploads.map((item) => {
            const isPreviewable =
              item.mediaType === 'video' ||
              (item.mediaType === 'image' && isBrowserRenderableImageUrl(item.url));
            const downloadHref = item.url.startsWith('/uploads/')
              ? `${item.url}?download=1`
              : item.url;

            return (
              <div
                key={item.id}
                className="space-y-2.5 rounded-lg border border-stone-200 bg-white p-3"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded bg-stone-900">
                  {item.mediaType === 'video' ? (
                    <>
                      <video
                        src={item.url}
                        controls
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                      <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
                        <Film className="h-3 w-3" /> Video
                      </span>
                    </>
                  ) : isPreviewable ? (
                    <img
                      src={item.url}
                      alt={item.caption.en || item.originalName || item.uploaderName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-stone-100 p-3 text-center">
                      <FileText className="h-8 w-8 text-[#7E1D1B]" />
                      <span className="rounded bg-stone-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                        {fileBadgeLabel(item)}
                      </span>
                      {item.originalName && (
                        <span className="max-w-full truncate text-[11px] font-medium text-stone-700">
                          {item.originalName}
                        </span>
                      )}
                      <a
                        href={downloadHref}
                        download={item.originalName || true}
                        className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-[10px] font-medium text-stone-800 hover:bg-stone-50"
                      >
                        <Download className="h-3 w-3" /> Download
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                  <span>{formatFileSize(item.sizeBytes)}</span>
                  <select
                    aria-label={`Visibility status for upload by ${item.uploaderName}`}
                    disabled={busyId === item.id}
                    value={item.status}
                    onChange={(e) =>
                      handleSaveItem(item, {
                        status: e.target.value as GuestUploadItem['status'],
                      })
                    }
                    className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[11px] font-medium text-stone-800"
                  >
                    <option value="approved">Approved (Live)</option>
                    <option value="pending">Pending Review</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </div>

                <input
                  aria-label="Uploader name"
                  value={item.uploaderName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUploads((prev) =>
                      prev.map((u) => (u.id === item.id ? { ...u, uploaderName: val } : u)),
                    );
                  }}
                  onBlur={() => handleSaveItem(item, { uploaderName: item.uploaderName })}
                  placeholder="Uploaded by"
                  className="w-full rounded border border-stone-300 px-2.5 py-1 text-xs"
                />
                <input
                  aria-label="Upload caption English"
                  value={item.caption.en}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUploads((prev) =>
                      prev.map((u) =>
                        u.id === item.id ? { ...u, caption: { ...u.caption, en: val } } : u,
                      ),
                    );
                  }}
                  onBlur={() => handleSaveItem(item, { caption: item.caption })}
                  placeholder="Caption (English)"
                  className="w-full rounded border border-stone-300 px-2.5 py-1 text-xs"
                />
                <input
                  aria-label="Upload caption Nepali"
                  value={item.caption.ne}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUploads((prev) =>
                      prev.map((u) =>
                        u.id === item.id ? { ...u, caption: { ...u.caption, ne: val } } : u,
                      ),
                    );
                  }}
                  onBlur={() => handleSaveItem(item, { caption: item.caption })}
                  placeholder="क्याप्शन (नेपाली)"
                  className="w-full rounded border border-stone-300 px-2.5 py-1 font-devanagari text-xs"
                />

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-stone-100 pt-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPreviewable && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => onPromoteToGallery(item)}
                        className="inline-flex items-center gap-1 rounded border border-stone-300 bg-stone-50 px-2 py-1 text-[10px] font-medium text-stone-800 hover:bg-stone-100"
                      >
                        <ArrowUpRight className="h-3 w-3" />
                        <span>Add to Gallery</span>
                      </button>
                    )}
                    {item.mediaType === 'image' && isPreviewable && onSetAsHero && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => onSetAsHero(item)}
                        className="inline-flex items-center gap-1 rounded border border-[#7E1D1B]/30 bg-[#FAF3EB] px-2 py-1 text-[10px] font-medium text-[#7E1D1B] hover:bg-[#f3e5d4]"
                      >
                        <ImageIcon className="h-3 w-3" />
                        <span>Set as Hero</span>
                      </button>
                    )}
                    {item.mediaType === 'image' && isPreviewable && onSetAsSecondary && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => onSetAsSecondary(item)}
                        className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-1 text-[10px] font-medium text-stone-800 hover:bg-stone-100"
                      >
                        <ImageIcon className="h-3 w-3" />
                        <span>Set as Venue</span>
                      </button>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-stone-300 bg-white px-2 py-1 text-[10px] font-medium text-stone-700 hover:bg-stone-50">
                      <Upload className="h-3 w-3" />
                      <span>Replace</span>
                      <input
                        type="file"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleReplaceFile(item, file);
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                    <a
                      href={downloadHref}
                      download={item.originalName || true}
                      aria-label={`Download upload by ${item.uploaderName}`}
                      className="rounded border border-stone-200 p-1 text-stone-600 hover:bg-stone-50"
                    >
                      <Download className="h-3 w-3" />
                    </a>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDelete(item)}
                    aria-label={`Delete upload by ${item.uploaderName}`}
                    className="rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
