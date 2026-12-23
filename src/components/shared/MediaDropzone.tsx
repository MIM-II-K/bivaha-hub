import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Film,
  ImagePlus,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { uploadMediaFile, type UploadedMediaResult } from '../../services/mediaUpload';
import { formatFileSize, type MediaKind, validateMediaFile } from '../../utils/mediaValidation';

interface UploadQueueItem {
  localId: string;
  name: string;
  sizeBytes: number;
  mediaType: MediaKind;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

interface MediaDropzoneProps {
  onUploaded: (result: UploadedMediaResult) => Promise<void> | void;
  invitationId?: string;
  allowVideo?: boolean;
  allowAnyFile?: boolean;
  acceptOverride?: string;
  multiple?: boolean;
  compact?: boolean;
  label?: string;
  hint?: string;
  className?: string;
}

export function MediaDropzone({
  onUploaded,
  invitationId,
  allowVideo = true,
  allowAnyFile = true,
  acceptOverride,
  multiple = true,
  compact = false,
  label,
  hint,
  className = '',
}: MediaDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);

  // Omit the accept attribute when allowAnyFile is enabled so every OS file picker shows All Files,
  // unless an explicit acceptOverride (e.g., audio/*) is supplied.
  const accept =
    acceptOverride !== undefined
      ? acceptOverride
      : allowAnyFile
        ? undefined
        : allowVideo
          ? 'image/*,video/*'
          : 'image/*';

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const toProcess = multiple ? files : [files[0]];

    for (const file of toProcess) {
      const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const check = validateMediaFile(file.type, file.size, {
        allowVideo,
        allowAnyFile,
        fileName: file.name,
      });

      if (!check.valid || !check.mediaType) {
        setQueue((prev) => [
          {
            localId,
            name: file.name,
            sizeBytes: file.size,
            mediaType: 'file',
            progress: 0,
            status: 'error',
            error: check.error || 'Could not upload file.',
          },
          ...prev,
        ]);
        continue;
      }

      setQueue((prev) => [
        {
          localId,
          name: file.name,
          sizeBytes: file.size,
          mediaType: check.mediaType!,
          progress: 2,
          status: 'uploading',
        },
        ...prev,
      ]);

      try {
        const result = await uploadMediaFile(file, {
          invitationId,
          allowVideo,
          allowAnyFile,
          onProgress: (pct) => {
            setQueue((prev) =>
              prev.map((q) => (q.localId === localId ? { ...q, progress: pct } : q)),
            );
          },
        });
        await onUploaded(result);
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === localId ? { ...q, progress: 100, status: 'done' } : q,
          ),
        );
      } catch (err) {
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === localId
              ? {
                  ...q,
                  status: 'error',
                  error: err instanceof Error ? err.message : 'Upload failed.',
                }
              : q,
          ),
        );
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed transition cursor-pointer text-center ${
          compact ? 'px-4 py-4' : 'px-6 py-8'
        } ${
          dragging
            ? 'border-[#7E1D1B] bg-[#FAF3EB]'
            : 'border-stone-300 bg-stone-50/70 hover:border-stone-400 hover:bg-stone-50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            if (e.target.files?.length) {
              processFiles(e.target.files);
            }
            e.target.value = '';
          }}
          className="sr-only"
        />

        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white border border-stone-200 text-[#7E1D1B] shadow-2xs">
          {allowVideo || allowAnyFile ? (
            <Upload className="h-4 w-4" />
          ) : (
            <ImagePlus className="h-4 w-4" />
          )}
        </div>

        <p className={`mt-2.5 font-medium text-stone-900 ${compact ? 'text-xs' : 'text-sm'}`}>
          {label ||
            (allowAnyFile
              ? 'Drag & drop any file, or choose from your device'
              : allowVideo
                ? 'Drag & drop photos or videos, or choose from your device'
                : 'Drag & drop an image, or choose from your device')}
        </p>
        <p className="mt-1 max-w-md text-[11px] text-stone-500">
          {hint ||
            (allowAnyFile
              ? 'All file formats accepted — photos, videos, PDFs & documents (up to 50 MB)'
              : allowVideo
                ? 'All image & video formats supported (up to 50 MB)'
                : 'All image formats supported (up to 25 MB)')}
        </p>
      </div>

      {queue.length > 0 && (
        <div className="space-y-2">
          {queue.slice(0, 6).map((item) => (
            <div
              key={item.localId}
              className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {item.status === 'uploading' && (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#7E1D1B]" />
                  )}
                  {item.status === 'done' && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  )}
                  {item.status === 'error' && (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-700" />
                  )}
                  {item.mediaType === 'video' ? (
                    <Film className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                  ) : item.mediaType === 'file' ? (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                  ) : null}
                  <span className="truncate font-medium text-stone-800">{item.name}</span>
                  <span className="shrink-0 text-[11px] text-stone-400">
                    {formatFileSize(item.sizeBytes)}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'uploading' && (
                    <span className="font-mono-tabular text-[11px] text-stone-600">
                      {item.progress}%
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Dismiss ${item.name}`}
                    onClick={() =>
                      setQueue((prev) => prev.filter((q) => q.localId !== item.localId))
                    }
                    className="text-stone-400 hover:text-stone-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {item.status === 'uploading' && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-[#7E1D1B] transition-all duration-150"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}

              {item.status === 'error' && item.error && (
                <p className="mt-1 text-[11px] text-rose-700">{item.error}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
