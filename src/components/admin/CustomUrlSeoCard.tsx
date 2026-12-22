import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Plus,
  QrCode,
  Sparkles,
  X,
} from 'lucide-react';
import type { Invitation } from '../../types/invitation';
import {
  buildAbsoluteInvitationUrl,
  buildInvitationPath,
  getCustomSlugValidationError,
  isSlugConflicting,
  resolveSeoDescription,
  resolveSeoTitle,
  shouldUseCleanRootUrl,
  suggestManualSlugs,
} from '../../utils/urlPaths';
import { normalizeSlug } from '../../utils/validation';

interface CustomUrlSeoCardProps {
  draft: Invitation;
  allInvitations: Invitation[];
  savedSlug?: string;
  onChange: (next: Invitation) => void;
  onOpenLive: (path: string) => void;
  onOpenQrStudio?: () => void;
}

export function CustomUrlSeoCard({
  draft,
  allInvitations,
  savedSlug,
  onChange,
  onOpenLive,
  onOpenQrStudio,
}: CustomUrlSeoCardProps) {
  const [newAlias, setNewAlias] = useState('');
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://bivaha-hub.vercel.app';
  const useCleanRoot = shouldUseCleanRootUrl(draft);
  const prefixLabel = useCleanRoot ? `${origin}/` : `${origin}/i/`;

  const normalizedSlug = normalizeSlug(draft.slug);
  const slugError = getCustomSlugValidationError(draft.slug);
  const conflict = !slugError ? isSlugConflicting(normalizedSlug, draft.id, allInvitations) : null;
  const isDirtySlug = Boolean(savedSlug && normalizeSlug(savedSlug) !== normalizedSlug);

  const livePath = buildInvitationPath(normalizedSlug || draft.slug, useCleanRoot);
  const liveUrl = buildAbsoluteInvitationUrl(origin, normalizedSlug || draft.slug, useCleanRoot);
  const suggestions = suggestManualSlugs(draft);
  const aliases = draft.urlAliases ?? [];

  const seoTitle = draft.seo?.title ?? '';
  const seoDesc = draft.seo?.description ?? '';
  const previewTitle = resolveSeoTitle(draft);
  const previewDesc = resolveSeoDescription(draft);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = liveUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleAddAlias = () => {
    setAliasError(null);
    const cleaned = normalizeSlug(newAlias);
    const err = getCustomSlugValidationError(cleaned);
    if (err) {
      setAliasError(err);
      return;
    }
    if (cleaned === normalizedSlug) {
      setAliasError('This already matches the main custom URL.');
      return;
    }
    if (aliases.includes(cleaned)) {
      setAliasError('This alias is already saved.');
      return;
    }
    const aliasConflict = isSlugConflicting(cleaned, draft.id, allInvitations);
    if (aliasConflict) {
      setAliasError(
        `Already used by ${aliasConflict.conflictingInvitation.couple.partner1.en} & ${aliasConflict.conflictingInvitation.couple.partner2.en}.`,
      );
      return;
    }
    onChange({
      ...draft,
      urlAliases: [...aliases, cleaned],
    });
    setNewAlias('');
  };

  const handleRemoveAlias = (aliasToRemove: string) => {
    onChange({
      ...draft,
      urlAliases: aliases.filter((a) => a !== aliasToRemove),
    });
  };

  return (
    <section
      aria-labelledby="custom-url-seo-heading"
      className="rounded-xl border border-stone-200 bg-stone-50/70 p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="custom-url-seo-heading"
            className="flex items-center gap-2 text-sm font-semibold text-stone-900"
          >
            <Link2 className="h-4 w-4 text-[#7E1D1B]" />
            <span>Custom URL &amp; Search Appearance</span>
          </h3>
          <p className="mt-0.5 text-xs text-stone-600">
            Customize the shareable link and search snippet for this wedding. Old links and QR codes
            stay working automatically when you rename a URL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenQrStudio && (
            <button
              type="button"
              onClick={onOpenQrStudio}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7E1D1B] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#641513]"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Print QR Card</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenLive(livePath)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open</span>
          </button>
        </div>
      </div>

      {/* Main Custom URL Input */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="custom-url-slug-input" className="text-xs font-medium text-stone-800">
            Manual Invitation URL
          </label>
          {draft.slug !== normalizedSlug && normalizedSlug && (
            <button
              type="button"
              onClick={() => onChange({ ...draft, slug: normalizedSlug })}
              className="text-[11px] font-medium text-[#7E1D1B] underline underline-offset-2 hover:text-[#641513]"
            >
              Format as &ldquo;{normalizedSlug}&rdquo;
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center rounded-lg border border-stone-300 bg-white focus-within:border-[#7E1D1B] focus-within:ring-1 focus-within:ring-[#7E1D1B]/30 overflow-hidden">
          <span className="border-b sm:border-b-0 sm:border-r border-stone-200 bg-stone-100 px-3 py-2 text-xs font-mono-tabular text-stone-500 truncate">
            {prefixLabel}
          </span>
          <input
            id="custom-url-slug-input"
            type="text"
            value={draft.slug}
            onChange={(e) => onChange({ ...draft, slug: e.target.value })}
            placeholder="aarav-weds-prisha"
            aria-invalid={Boolean(slugError || conflict)}
            className="flex-1 px-3 py-2 text-sm font-mono-tabular text-stone-900 focus:outline-none"
          />
        </div>

        {/* Live validation feedback */}
        {slugError ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{slugError}</span>
          </p>
        ) : conflict ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Already used ({conflict.matchedVia}) by{' '}
              <strong>
                {conflict.conflictingInvitation.couple.partner1.en} &amp;{' '}
                {conflict.conflictingInvitation.couple.partner2.en}
              </strong>
              .
            </span>
          </p>
        ) : (
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-emerald-800">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>
              Live address: <span className="font-mono-tabular font-medium">{livePath}</span>
              {useCleanRoot && (
                <span className="text-stone-500"> · legacy /i/{normalizedSlug} also works</span>
              )}
            </span>
          </p>
        )}

        {isDirtySlug && savedSlug && (
          <p className="text-[11px] text-amber-800">
            Renaming from <span className="font-mono-tabular">/{savedSlug}</span> — when you save,
            the old link will be kept as an alias so existing QR codes keep opening this page.
          </p>
        )}

        {/* 1-click suggestions */}
        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500">
              <Sparkles className="h-3 w-3" />
              Suggestions:
            </span>
            {suggestions.map((suggestion) => {
              const active = normalizedSlug === suggestion;
              return (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onChange({ ...draft, slug: suggestion })}
                  className={`rounded-md border px-2 py-1 text-[11px] font-mono-tabular transition ${
                    active
                      ? 'border-[#7E1D1B] bg-[#7E1D1B] text-white'
                      : 'border-stone-300 bg-white text-stone-700 hover:border-stone-500 hover:bg-stone-50'
                  }`}
                >
                  /{suggestion}
                </button>
              );
            })}
          </div>
        )}

        <label className="flex items-center gap-2 pt-1 text-xs text-stone-700 cursor-pointer">
          <input
            type="checkbox"
            checked={useCleanRoot}
            onChange={(e) =>
              onChange({
                ...draft,
                seo: {
                  ...draft.seo,
                  cleanRootUrl: e.target.checked,
                },
              })
            }
            className="accent-[#7E1D1B]"
          />
          <span>
            Use short root URL (<span className="font-mono-tabular">/{normalizedSlug || 'your-url'}</span>)
            for sharing, QR codes, and search engines
          </span>
        </label>
      </div>

      {/* Previous URL Aliases */}
      <div className="border-t border-stone-200 pt-4 space-y-2.5">
        <div>
          <h4 className="text-xs font-semibold text-stone-800">
            Redirect / Alias URLs ({aliases.length})
          </h4>
          <p className="text-[11px] text-stone-500">
            Add alternate easy-to-type links (or keep previous URLs after renaming). They open this
            exact invitation and update to the main URL.
          </p>
        </div>

        {aliases.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {aliases.map((alias) => (
              <span
                key={alias}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-mono-tabular text-stone-800"
              >
                <span>/{alias}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveAlias(alias)}
                  aria-label={`Remove alias ${alias}`}
                  className="text-stone-400 hover:text-rose-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newAlias}
            onChange={(e) => {
              setNewAlias(e.target.value);
              setAliasError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddAlias();
              }
            }}
            placeholder="Add extra alias (e.g., patan-wedding-2027)"
            className="flex-1 min-w-[200px] rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-mono-tabular text-stone-900 focus:border-[#7E1D1B] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddAlias}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Alias</span>
          </button>
        </div>
        {aliasError && <p className="text-[11px] text-rose-700">{aliasError}</p>}
      </div>

      {/* Optional SEO Title & Description + Search Preview */}
      <div className="border-t border-stone-200 pt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="seo-title-input" className="font-medium text-stone-800">
                Search Title (optional)
              </label>
              <span
                className={`font-mono-tabular text-[11px] ${
                  seoTitle.length > 65 ? 'text-amber-700' : 'text-stone-500'
                }`}
              >
                {seoTitle.length}/60
              </span>
            </div>
            <input
              id="seo-title-input"
              type="text"
              maxLength={110}
              value={seoTitle}
              onChange={(e) =>
                onChange({
                  ...draft,
                  seo: { ...draft.seo, title: e.target.value },
                })
              }
              placeholder={previewTitle}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#7E1D1B] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="seo-desc-input" className="font-medium text-stone-800">
                Search Description (optional)
              </label>
              <span
                className={`font-mono-tabular text-[11px] ${
                  seoDesc.length > 165 ? 'text-amber-700' : 'text-stone-500'
                }`}
              >
                {seoDesc.length}/160
              </span>
            </div>
            <textarea
              id="seo-desc-input"
              rows={2}
              maxLength={240}
              value={seoDesc}
              onChange={(e) =>
                onChange({
                  ...draft,
                  seo: { ...draft.seo, description: e.target.value },
                })
              }
              placeholder={previewDesc}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#7E1D1B] focus:outline-none"
            />
          </div>
        </div>

        {/* Google-style Search Result Preview */}
        <div className="rounded-lg border border-stone-200 bg-white p-4 flex flex-col justify-center">
          <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
            <Globe className="h-3.5 w-3.5 text-stone-400 shrink-0" />
            <span className="truncate font-mono-tabular">{liveUrl}</span>
          </div>
          <p className="mt-1 text-sm font-medium text-[#1A0DAB] leading-snug line-clamp-2">
            {previewTitle}
          </p>
          <p className="mt-1 text-xs text-stone-600 leading-relaxed line-clamp-3">
            {previewDesc || 'Join us to celebrate our wedding ceremony and reception.'}
          </p>
        </div>
      </div>
    </section>
  );
}
