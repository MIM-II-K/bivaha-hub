import { useEffect, useState } from 'react';
import { Check, Copy, Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { Invitation } from '../../types/invitation';
import {
  fetchCoupleAccessConfig,
  saveCoupleAccessConfig,
} from '../../services/coupleAccess';
import {
  buildCoupleEditUrl,
  isValidEmail,
  MAX_COUPLE_EMAILS,
  normalizeEmail,
} from '../../utils/coupleAccess';
import { buildAbsoluteInvitationUrl, shouldUseCleanRootUrl } from '../../utils/urlPaths';

interface CoupleAccessCardProps {
  invitation: Invitation;
}

export function CoupleAccessCard({ invitation }: CoupleAccessCardProps) {
  const [enabled, setEnabled] = useState(true);
  const [emails, setEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const publicUrl = buildAbsoluteInvitationUrl(
    origin,
    invitation.slug,
    shouldUseCleanRootUrl(invitation),
  );
  const coupleEditUrl = buildCoupleEditUrl(publicUrl);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotice(null);
    fetchCoupleAccessConfig(invitation.id)
      .then((cfg) => {
        if (!active) return;
        setEnabled(cfg.enabled);
        setEmails(cfg.emails);
      })
      .catch(() => {
        if (!active) return;
        setEnabled(true);
        setEmails([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invitation.id]);

  const persist = async (nextEnabled: boolean, nextEmails: string[], successText: string) => {
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveCoupleAccessConfig(invitation.id, {
        enabled: nextEnabled,
        emails: nextEmails,
      });
      setEnabled(saved.enabled);
      setEmails(saved.emails);
      setNotice({ tone: 'ok', text: successText });
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not save couple access settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeEmail(emailInput);
    if (!isValidEmail(normalized)) {
      setNotice({ tone: 'error', text: 'Enter a valid Google account email address.' });
      return;
    }
    if (emails.includes(normalized)) {
      setNotice({ tone: 'error', text: 'That email is already authorized for this invitation.' });
      return;
    }
    if (emails.length >= MAX_COUPLE_EMAILS) {
      setNotice({
        tone: 'error',
        text: `Up to ${MAX_COUPLE_EMAILS} authorized couple emails are supported.`,
      });
      return;
    }
    const nextEmails = [...emails, normalized];
    setEmailInput('');
    await persist(enabled, nextEmails, `Authorized ${normalized} to upload & edit media.`);
  };

  const handleRemoveEmail = async (target: string) => {
    const nextEmails = emails.filter((em) => em !== target);
    await persist(enabled, nextEmails, `Removed ${target} from couple edit access.`);
  };

  const handleToggleEnabled = async (nextEnabled: boolean) => {
    await persist(
      nextEnabled,
      emails,
      nextEnabled
        ? 'Couple upload & edit access enabled.'
        : 'Couple editing paused — only admin can make changes.',
    );
  };

  const handleCopyCoupleLink = async () => {
    try {
      await navigator.clipboard.writeText(coupleEditUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = coupleEditUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#7E1D1B]/20 bg-[#FAF7F2] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7E1D1B]/10 text-[#7E1D1B]">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              Couple Edit Access (Guests Are RSVP-Only)
            </h3>
            <p className="mt-0.5 text-xs text-stone-600">
              Guests who scan the QR code can only view the invitation and RSVP. Add the bride &amp; groom&apos;s Google emails below so only they (and you) can upload photos, videos, or music.
            </p>
          </div>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800">
          <input
            type="checkbox"
            checked={enabled}
            disabled={saving || loading}
            onChange={(e) => handleToggleEnabled(e.target.checked)}
            className="accent-[#7E1D1B]"
          />
          <span>Allow couple uploads</span>
        </label>
      </div>

      {/* Authorized Couple Emails */}
      <form onSubmit={handleAddEmail} className="flex flex-wrap items-end gap-2">
        <div className="min-w-[220px] flex-1">
          <label
            htmlFor="couple-access-email"
            className="block text-xs font-medium text-stone-700"
          >
            Add Couple Google Email
          </label>
          <input
            id="couple-access-email"
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="e.g., aarav.prisha@gmail.com"
            disabled={saving || loading}
            className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-900 focus:border-[#7E1D1B] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving || loading}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7E1D1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#641513] disabled:opacity-60 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Authorize Email</span>
        </button>
      </form>

      {loading ? (
        <p className="text-xs text-stone-500">Loading authorized couple emails...</p>
      ) : emails.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-stone-300 bg-white/70 px-3 py-2.5 text-xs text-stone-600">
          <Lock className="h-3.5 w-3.5 shrink-0 text-stone-400" />
          <span>
            No couple emails added yet. Right now only you (admin) can upload or change media on this invitation.
          </span>
        </div>
      ) : (
        <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
          {emails.map((email) => (
            <li key={email} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
              <span className="min-w-0 truncate font-medium text-stone-900">{email}</span>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleRemoveEmail(email)}
                aria-label={`Remove ${email} from couple edit access`}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Private Couple Edit Link */}
      <div className="border-t border-stone-200/80 pt-3">
        <label className="block text-xs font-medium text-stone-700">
          Private Couple Edit Link (do not print on guest QR cards)
        </label>
        <div className="mt-1.5 flex items-center gap-2">
          <input
            readOnly
            value={coupleEditUrl}
            aria-label="Private couple edit link"
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-[38px] w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-mono-tabular text-stone-700"
          />
          <button
            type="button"
            onClick={handleCopyCoupleLink}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className={`text-xs font-medium ${
            notice.tone === 'error' ? 'text-rose-700' : 'text-emerald-700'
          }`}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}
