import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import type { Invitation } from '../../types/invitation';
import { buildInvitationPath, shouldUseCleanRootUrl } from '../../utils/urlPaths';

interface QrSharePanelProps {
  invitation: Invitation;
  initialGuestName?: string;
  initialGuestToken?: string;
  onPublishNow?: () => void;
  publishing?: boolean;
}

function copyTextFallback(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function QrSharePanel({
  invitation,
  initialGuestName = '',
  initialGuestToken = '',
  onPublishNow,
  publishing = false,
}: QrSharePanelProps) {
  const [guestName, setGuestName] = useState(initialGuestName);
  const [guestToken, setGuestToken] = useState(initialGuestToken);
  const [useCustomDomain, setUseCustomDomain] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const svgWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setGuestName(initialGuestName);
    setGuestToken(initialGuestToken);
  }, [initialGuestName, initialGuestToken]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const hasCustomDomain = Boolean(invitation.customDomain && invitation.customDomain.trim());
  const invPath = buildInvitationPath(invitation.slug, shouldUseCleanRootUrl(invitation));
  const baseUrl =
    useCustomDomain && hasCustomDomain
      ? `https://${invitation.customDomain!.trim().replace(/^https?:\/\//, '')}`
      : `${origin}${invPath}`;

  const queryParams = new URLSearchParams();
  if (guestToken.trim()) {
    queryParams.set('invite', guestToken.trim());
  }
  if (guestName.trim()) {
    queryParams.set('guest', guestName.trim());
  }
  const shareUrl = queryParams.toString() ? `${baseUrl}?${queryParams.toString()}` : baseUrl;

  const whatsappText = guestName.trim()
    ? `Namaste ${guestName.trim()}, you are warmly invited to the wedding celebration of ${invitation.couple.partner1.en} & ${invitation.couple.partner2.en}. View your invitation & RSVP: ${shareUrl}`
    : `You are warmly invited to the wedding celebration of ${invitation.couple.partner1.en} & ${invitation.couple.partner2.en}. View invitation & RSVP: ${shareUrl}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const handleCopy = async () => {
    setCopyError(null);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
      } else if (copyTextFallback(shareUrl)) {
        setCopied(true);
      } else {
        setCopyError('Select the URL field and copy manually.');
        return;
      }
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      if (copyTextFallback(shareUrl)) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } else {
        setCopyError('Select the URL field and copy manually.');
      }
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${invitation.couple.partner1.en} & ${invitation.couple.partner2.en} — Wedding Invitation`,
          text: whatsappText,
          url: shareUrl,
        });
      } catch {
        // User dismissed share sheet
      }
    }
  };

  const getSvgElement = (): SVGSVGElement | null =>
    svgWrapperRef.current?.querySelector('svg') ?? null;

  const handleDownloadSvg = () => {
    const svg = getSvgElement();
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${invitation.slug}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadStatus('SVG downloaded');
    window.setTimeout(() => setDownloadStatus(null), 2000);
  };

  const handleDownloadPng = () => {
    const svg = getSvgElement();
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const size = 1024;
      const padding = 96;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, padding, padding, size - padding * 2, size - padding * 2);
      URL.revokeObjectURL(url);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const pngUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${invitation.slug}-qr.png`;
        a.click();
        URL.revokeObjectURL(pngUrl);
        setDownloadStatus('High-res PNG downloaded');
        window.setTimeout(() => setDownloadStatus(null), 2000);
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setDownloadStatus('PNG export unavailable');
    };
    img.src = url;
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="space-y-4">
      {invitation.status !== 'published' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              This invitation is currently <strong className="capitalize">{invitation.status}</strong>.
              Guests scanning this QR code will only see it once it is published.
            </span>
          </div>
          {onPublishNow && (
            <button
              type="button"
              onClick={onPublishNow}
              disabled={publishing}
              className="rounded-md bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-60"
            >
              {publishing ? 'Publishing...' : 'Publish Now'}
            </button>
          )}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
        <div className="flex flex-col items-center justify-center rounded-xl border border-stone-200 bg-white p-4">
          <div ref={svgWrapperRef} className="rounded-lg border border-stone-100 bg-white p-2">
            <QRCodeSVG
              value={shareUrl}
              size={156}
              bgColor="#ffffff"
              fgColor="#1c1917"
              level="M"
              includeMargin
            />
          </div>
          <span className="mt-2 text-center text-[11px] text-stone-500">
            Scan to open invitation
          </span>
          <div className="mt-3 flex w-full gap-1.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
            >
              <Download className="h-3 w-3" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
            >
              <Download className="h-3 w-3" />
              <span>SVG</span>
            </button>
          </div>
          {downloadStatus && (
            <span className="mt-1.5 text-[11px] font-medium text-emerald-700">{downloadStatus}</span>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="guest-link-input" className="block text-xs font-medium text-stone-700">
              Personalize for specific guest or family (optional)
            </label>
            <input
              id="guest-link-input"
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="e.g., Shrestha Family"
              className="mt-1.5 min-h-[44px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-2 text-base sm:text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
            />
          </div>

          {hasCustomDomain && (
            <label className="flex items-center gap-2 text-xs text-stone-700">
              <input
                type="checkbox"
                checked={useCustomDomain}
                onChange={(e) => setUseCustomDomain(e.target.checked)}
                className="accent-stone-900"
              />
              <span>
                Use custom domain (<span className="font-mono-tabular">{invitation.customDomain}</span>)
              </span>
            </label>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700">Direct invitation URL</label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                readOnly
                value={shareUrl}
                aria-label="Shareable invitation URL"
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-mono-tabular text-stone-700"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-800 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {copyError && <p className="mt-1 text-[11px] text-rose-700">{copyError}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold sm:font-medium text-white hover:bg-emerald-800 active:scale-[0.99] whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Share via WhatsApp</span>
            </a>
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex min-h-[44px] sm:min-h-0 items-center justify-center gap-1.5 rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 active:scale-[0.99] whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>
            )}
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] sm:min-h-0 items-center justify-center gap-1.5 rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 active:scale-[0.99] whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Link</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ShareAndQrModalProps {
  invitation: Invitation;
  open: boolean;
  onClose: () => void;
  initialGuestName?: string;
  initialGuestToken?: string;
  onPublishNow?: () => void;
  publishing?: boolean;
}

export function ShareAndQrModal({
  invitation,
  open,
  onClose,
  initialGuestName,
  initialGuestToken,
  onPublishNow,
  publishing,
}: ShareAndQrModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share invitation and QR code"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92dvh] sm:max-h-[90vh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-xl border border-stone-200 bg-white px-5 pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 text-stone-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-stone-300 sm:hidden" aria-hidden="true" />
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
          <div className="min-w-0">
            <h3 className="font-cormorant text-2xl font-semibold text-stone-900">
              Share Invitation &amp; QR Code
            </h3>
            <p className="mt-0.5 truncate text-xs text-stone-500">
              {invitation.couple.partner1.en} &amp; {invitation.couple.partner2.en} ·{' '}
              {buildInvitationPath(invitation.slug, shouldUseCleanRootUrl(invitation))}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="inline-flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl sm:rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <QrSharePanel
          invitation={invitation}
          initialGuestName={initialGuestName}
          initialGuestToken={initialGuestToken}
          onPublishNow={onPublishNow}
          publishing={publishing}
        />
      </div>
    </div>
  );
}
