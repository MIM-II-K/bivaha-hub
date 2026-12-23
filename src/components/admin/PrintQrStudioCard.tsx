import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  MessageCircle,
  Printer,
  Share2,
} from 'lucide-react';
import type { Invitation } from '../../types/invitation';
import {
  PRINT_CARD_PRESETS,
  PRINT_CARD_SIZES,
  QR_ERROR_LEVELS,
  buildQrTargetUrl,
  formatPrintableUrl,
  getPrintCardPreset,
  getPrintCardSize,
  type PrintCardPresetId,
  type PrintCardSizeId,
  type QrErrorLevel,
  type QrExportMode,
} from '../../utils/qrCard';
import {
  downloadPrintCardPng,
  downloadPrintCardSvg,
  printCardSheet,
} from '../../utils/qrCardExporter';

interface PrintQrStudioCardProps {
  invitation: Invitation;
  onPublishNow?: () => void;
  onEditCustomUrl?: () => void;
  publishing?: boolean;
}

function copyFallback(text: string): boolean {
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

export function PrintQrStudioCard({
  invitation,
  onPublishNow,
  onEditCustomUrl,
  publishing = false,
}: PrintQrStudioCardProps) {
  const [presetId, setPresetId] = useState<PrintCardPresetId>('ivory-crimson');
  const [sizeId, setSizeId] = useState<PrintCardSizeId>('insert-card');
  const [mode, setMode] = useState<QrExportMode>('card');
  const [errorLevel, setErrorLevel] = useState<QrErrorLevel>('Q');
  const [eyebrowText, setEyebrowText] = useState('Scan to Open & RSVP');
  const [footerNote, setFooterNote] = useState('Kindly scan with your phone camera');
  const [guestName, setGuestName] = useState('');
  const [useCustomDomain, setUseCustomDomain] = useState(false);
  const [showNepali, setShowNepali] = useState(true);
  const [showDate, setShowDate] = useState(true);
  const [showUrlText, setShowUrlText] = useState(true);
  const [showCropMarks, setShowCropMarks] = useState(false);

  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [exporting, setExporting] = useState(false);

  const qrSvgWrapperRef = useRef<HTMLDivElement | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const hasCustomDomain = Boolean(invitation.customDomain && invitation.customDomain.trim());
  const targetUrl = buildQrTargetUrl({
    origin,
    invitation,
    useCustomDomain,
    guestName,
  });
  const printableUrl = formatPrintableUrl(targetUrl);

  const preset = getPrintCardPreset(presetId);
  const size = getPrintCardSize(sizeId);
  const isTall = sizeId === 'insert-card';
  const isMini = sizeId === 'mini-seal';
  const hasNepaliNames = Boolean(invitation.couple.partner1.ne && invitation.couple.partner2.ne);

  const coupleEn = `${invitation.couple.partner1.en} & ${invitation.couple.partner2.en}`;
  const coupleNe = hasNepaliNames
    ? `${invitation.couple.partner1.ne} र ${invitation.couple.partner2.ne}`
    : '';

  const whatsappText = guestName.trim()
    ? `Namaste ${guestName.trim()}, you are warmly invited to the wedding celebration of ${coupleEn}. View your invitation & RSVP: ${targetUrl}`
    : `You are warmly invited to the wedding celebration of ${coupleEn}. View invitation & RSVP: ${targetUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const getQrSvg = (): SVGSVGElement | null =>
    qrSvgWrapperRef.current?.querySelector('svg') ?? null;

  const showNotice = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setStatusMessage({ tone, text });
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 2800);
  };

  const renderOptions = {
    invitation,
    targetUrl,
    presetId,
    sizeId,
    mode,
    eyebrowText,
    footerNote,
    showNepali,
    showDate,
    showUrlText,
    showCropMarks,
    guestName,
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(targetUrl);
      } else if (!copyFallback(targetUrl)) {
        showNotice('Copy failed — select the URL field manually.', 'error');
        return;
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      if (copyFallback(targetUrl)) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } else {
        showNotice('Copy failed — select the URL field manually.', 'error');
      }
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `${coupleEn} — Wedding Invitation`,
        text: whatsappText,
        url: targetUrl,
      });
    } catch {
      // User dismissed share dialog
    }
  };

  const handleDownloadCardPng = async () => {
    const svg = getQrSvg();
    if (!svg) return;
    setExporting(true);
    try {
      const filename = await downloadPrintCardPng(svg, { ...renderOptions, mode: 'card' });
      showNotice(`Downloaded ${filename}`);
    } catch {
      showNotice('Could not export PNG card. Try vector SVG instead.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadCardSvg = () => {
    const svg = getQrSvg();
    if (!svg) return;
    const filename = downloadPrintCardSvg(svg, { ...renderOptions, mode: 'card' });
    showNotice(`Downloaded ${filename}`);
  };

  const handleDownloadRawPng = async () => {
    const svg = getQrSvg();
    if (!svg) return;
    setExporting(true);
    try {
      const filename = await downloadPrintCardPng(svg, { ...renderOptions, mode: 'qr-only' });
      showNotice(`Downloaded ${filename}`);
    } catch {
      showNotice('Could not export raw QR PNG.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadRawSvg = () => {
    const svg = getQrSvg();
    if (!svg) return;
    const filename = downloadPrintCardSvg(svg, { ...renderOptions, mode: 'qr-only' });
    showNotice(`Downloaded ${filename}`);
  };

  const handlePrint = () => {
    const svg = getQrSvg();
    if (!svg) return;
    printCardSheet(svg, { ...renderOptions, mode });
    showNotice('Opened print preview sheet');
  };

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-stone-900">
            Print Card &amp; QR Code Studio
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Generate print-ready wedding insert cards or standalone high-resolution QR codes linked directly to the couple&apos;s custom URL. Guests scanning the QR can only view &amp; RSVP — uploads and changes stay locked to the couple and admin.
          </p>
        </div>
        {onEditCustomUrl && (
          <button
            type="button"
            onClick={onEditCustomUrl}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 whitespace-nowrap"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Edit Custom URL</span>
          </button>
        )}
      </div>

      {/* Unpublished Warning */}
      {invitation.status !== 'published' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              This invitation is currently <strong className="capitalize">{invitation.status}</strong>.
              Publish it before printing cards so guests scanning the QR code see the live wedding page.
            </span>
          </div>
          {onPublishNow && (
            <button
              type="button"
              onClick={onPublishNow}
              disabled={publishing}
              className="rounded-md bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-60 whitespace-nowrap"
            >
              {publishing ? 'Publishing...' : 'Publish Now'}
            </button>
          )}
        </div>
      )}

      {/* Main Split: Live Print Preview + Studio Controls */}
      <div className="grid gap-6 lg:grid-cols-[minmax(280px,360px)_1fr]">
        {/* Left: Live Stationery Card Preview */}
        <div className="flex flex-col items-center rounded-xl border border-stone-200 bg-stone-100/80 p-5">
          {/* Preview Mode Toggle */}
          <div className="mb-4 inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setMode('card')}
              className={`rounded-md px-3 py-1.5 transition ${
                mode === 'card' ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Print Card
            </button>
            <button
              type="button"
              onClick={() => setMode('qr-only')}
              className={`rounded-md px-3 py-1.5 transition ${
                mode === 'qr-only' ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              QR Code Only
            </button>
          </div>

          {/* Card Surface */}
          {mode === 'card' ? (
            <div
              className={`relative flex w-full max-w-[300px] flex-col items-center justify-between overflow-hidden rounded-sm shadow-lg transition-colors duration-200 ${size.aspectClass}`}
              style={{
                backgroundColor: preset.background,
                padding: isTall ? '18px' : '14px',
              }}
            >
              {/* Crop mark corners */}
              {showCropMarks && (
                <div className="pointer-events-none absolute inset-2" aria-hidden="true">
                  <span className="absolute left-0 top-0 h-2.5 w-2.5 border-l border-t opacity-60" style={{ borderColor: preset.secondaryText }} />
                  <span className="absolute right-0 top-0 h-2.5 w-2.5 border-r border-t opacity-60" style={{ borderColor: preset.secondaryText }} />
                  <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l opacity-60" style={{ borderColor: preset.secondaryText }} />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r opacity-60" style={{ borderColor: preset.secondaryText }} />
                </div>
              )}

              {/* Double Stationery Frame */}
              <div
                className="flex h-full w-full flex-col items-center justify-between px-3 py-4 text-center"
                style={{
                  border: `1.5px solid ${preset.outerBorder}`,
                  outline: `1px solid ${preset.innerBorder}`,
                  outlineOffset: '-5px',
                }}
              >
                <div className="space-y-1">
                  {eyebrowText.trim() && !isMini && (
                    <p
                      className="text-[9px] font-semibold uppercase tracking-[0.2em]"
                      style={{ color: preset.accentText }}
                    >
                      {eyebrowText}
                    </p>
                  )}
                  <h4
                    className={`font-cormorant font-semibold leading-tight ${
                      isTall ? 'text-[22px]' : isMini ? 'text-sm' : 'text-lg'
                    }`}
                    style={{ color: preset.primaryText }}
                  >
                    {coupleEn}
                  </h4>
                  {showNepali && coupleNe && !isMini && (
                    <p
                      className={`font-devanagari font-medium ${isTall ? 'text-xs' : 'text-[10px]'}`}
                      style={{ color: preset.accentText }}
                    >
                      {coupleNe}
                    </p>
                  )}
                  {guestName.trim() && isTall && (
                    <p
                      className="font-cormorant text-xs italic"
                      style={{ color: preset.secondaryText }}
                    >
                      For {guestName.trim()}
                    </p>
                  )}
                </div>

                {/* High-contrast QR container */}
                <div
                  ref={qrSvgWrapperRef}
                  className="rounded-lg border p-2 shadow-xs"
                  style={{
                    backgroundColor: preset.qrFrameBg,
                    borderColor: preset.qrFrameBorder,
                  }}
                >
                  <QRCodeSVG
                    value={targetUrl}
                    size={isTall ? 142 : isMini ? 112 : 124}
                    bgColor="#FFFFFF"
                    fgColor={preset.qrFg}
                    level={errorLevel}
                    includeMargin
                  />
                </div>

                <div className="space-y-1">
                  {footerNote.trim() && !isMini && (
                    <p
                      className={`${isTall ? 'text-[10px]' : 'text-[9px]'} font-medium`}
                      style={{ color: preset.primaryText }}
                    >
                      {footerNote}
                    </p>
                  )}
                  {showDate && invitation.hero.dateDisplay.en && isTall && (
                    <p
                      className="text-[9px] uppercase tracking-wider"
                      style={{ color: preset.secondaryText }}
                    >
                      {invitation.hero.dateDisplay.en}
                    </p>
                  )}
                  {showUrlText && (
                    <p
                      className="break-all font-mono-tabular text-[8.5px] font-semibold leading-snug"
                      style={{ color: preset.accentText }}
                    >
                      {printableUrl}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
              <div ref={qrSvgWrapperRef}>
                <QRCodeSVG
                  value={targetUrl}
                  size={196}
                  bgColor="#FFFFFF"
                  fgColor={preset.qrFg}
                  level={errorLevel}
                  includeMargin
                />
              </div>
              <p className="mt-3 max-w-[220px] break-all text-center font-mono-tabular text-[10px] text-stone-500">
                {printableUrl}
              </p>
            </div>
          )}

          <p className="mt-3 text-center text-[11px] text-stone-500">
            {mode === 'card'
              ? `${size.label} · ${size.dimensionsLabel}`
              : '1024 × 1024 px PNG or infinite vector SVG'}
          </p>
        </div>

        {/* Right: Customization, Downloads & Sharing */}
        <div className="space-y-5">
          {/* Direct Custom URL Copy Bar */}
          <div>
            <label className="block text-xs font-medium text-stone-700">
              QR Code Destination URL
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                readOnly
                value={targetUrl}
                aria-label="QR code destination URL"
                onFocus={(e) => e.currentTarget.select()}
                className="min-h-[42px] sm:min-h-0 w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-mono-tabular text-stone-800"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[42px] sm:min-h-0 shrink-0 items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-stone-800 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {hasCustomDomain && (
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-stone-700">
                <input
                  type="checkbox"
                  checked={useCustomDomain}
                  onChange={(e) => setUseCustomDomain(e.target.checked)}
                  className="accent-[#7E1D1B]"
                />
                <span>
                  Use custom domain (<span className="font-mono-tabular">{invitation.customDomain}</span>)
                </span>
              </label>
            )}
          </div>

          {/* Card Style Swatches */}
          <div>
            <span className="block text-xs font-medium text-stone-700">Card Palette</span>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PRINT_CARD_PRESETS.map((item) => {
                const active = item.id === presetId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPresetId(item.id)}
                    className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition ${
                      active
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border"
                      style={{
                        backgroundColor: item.background,
                        borderColor: item.outerBorder,
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Print Size & Error Correction */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-medium text-stone-700">Card Size</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {PRINT_CARD_SIZES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSizeId(item.id)}
                    className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                      sizeId === item.id
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="qr-error-level" className="block text-xs font-medium text-stone-700">
                Scan Resilience
              </label>
              <select
                id="qr-error-level"
                value={errorLevel}
                onChange={(e) => setErrorLevel(e.target.value as QrErrorLevel)}
                className="mt-1.5 min-h-[38px] w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-base sm:text-xs text-stone-800 focus:border-stone-900 focus:outline-none"
              >
                {QR_ERROR_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label} — {lvl.hint}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Editable Card Text & Optional Guest */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="qr-card-eyebrow" className="block text-xs font-medium text-stone-700">
                Card Header Line
              </label>
              <input
                id="qr-card-eyebrow"
                type="text"
                value={eyebrowText}
                onChange={(e) => setEyebrowText(e.target.value)}
                placeholder="Scan to Open & RSVP"
                className="mt-1 min-h-[40px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-base sm:text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="qr-card-footer" className="block text-xs font-medium text-stone-700">
                Scan Prompt
              </label>
              <input
                id="qr-card-footer"
                type="text"
                value={footerNote}
                onChange={(e) => setFooterNote(e.target.value)}
                placeholder="Kindly scan with your phone"
                className="mt-1 min-h-[40px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-base sm:text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="qr-card-guest" className="block text-xs font-medium text-stone-700">
                For Guest / Family (opt.)
              </label>
              <input
                id="qr-card-guest"
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g., Shrestha Family"
                className="mt-1 min-h-[40px] sm:min-h-0 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-base sm:text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Display Toggles */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-700">
            {hasNepaliNames && (
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showNepali}
                  onChange={(e) => setShowNepali(e.target.checked)}
                  className="accent-[#7E1D1B]"
                />
                <span>Nepali Names</span>
              </label>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showDate}
                onChange={(e) => setShowDate(e.target.checked)}
                className="accent-[#7E1D1B]"
              />
              <span>Wedding Date</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showUrlText}
                onChange={(e) => setShowUrlText(e.target.checked)}
                className="accent-[#7E1D1B]"
              />
              <span>Print URL Text</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showCropMarks}
                onChange={(e) => setShowCropMarks(e.target.checked)}
                className="accent-[#7E1D1B]"
              />
              <span>Crop Marks</span>
            </label>
          </div>

          {/* Export Buttons */}
          <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadCardPng}
                disabled={exporting}
                className="inline-flex min-h-[42px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-[#7E1D1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#641513] disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Print Card PNG</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCardSvg}
                className="inline-flex min-h-[42px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-stone-900 bg-white px-4 py-2 text-xs font-semibold text-stone-900 hover:bg-stone-100 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Print Card SVG</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-stone-500">QR matrix only:</span>
              <button
                type="button"
                onClick={handleDownloadRawPng}
                disabled={exporting}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
              >
                <Download className="h-3 w-3" />
                <span>PNG (1024px)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadRawSvg}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
              >
                <Download className="h-3 w-3" />
                <span>Vector SVG</span>
              </button>
            </div>

            {statusMessage && (
              <p
                role="status"
                className={`text-[11px] font-medium ${
                  statusMessage.tone === 'error' ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {statusMessage.text}
              </p>
            )}
          </div>

          {/* Direct Sharing Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] sm:min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Share via WhatsApp</span>
            </a>
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex min-h-[42px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>
            )}
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Live Link</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
