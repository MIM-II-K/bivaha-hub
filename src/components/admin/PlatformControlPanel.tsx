import { useState } from 'react';
import { Check, Eye, EyeOff, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { SHOWCASE_INVITATIONS } from '../../data/showcaseCatalog';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../services/repository';
import type { AdminUserRecord, Invitation, PlatformSettings } from '../../types/invitation';

interface PlatformControlPanelProps {
  settings: PlatformSettings;
  onChangeSettings: (next: PlatformSettings) => void;
  onSaveSettings: () => Promise<void>;
  savingSettings: boolean;
  invitations: Invitation[];
  admins: AdminUserRecord[];
  currentUserUid: string;
  currentUserEmail: string | null;
  onAddAdmin: (input: { uid: string; email: string; label?: string }) => Promise<void>;
  onRemoveAdmin: (uid: string) => Promise<void>;
}

export function PlatformControlPanel({
  settings,
  onChangeSettings,
  onSaveSettings,
  savingSettings,
  invitations,
  admins,
  currentUserUid,
  currentUserEmail,
  onAddAdmin,
  onRemoveAdmin,
}: PlatformControlPanelProps) {
  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  const toggleHiddenShowcase = (slug: string) => {
    const exists = settings.hiddenShowcaseSlugs.includes(slug);
    const nextSlugs = exists
      ? settings.hiddenShowcaseSlugs.filter((s) => s !== slug)
      : [...settings.hiddenShowcaseSlugs, slug];
    onChangeSettings({ ...settings, hiddenShowcaseSlugs: nextSlugs });
  };

  const featuredChoices = Array.from(
    new Map(
      [...invitations, ...SHOWCASE_INVITATIONS].map((inv) => [
        inv.slug,
        { slug: inv.slug, label: `${inv.couple.partner1.en} & ${inv.couple.partner2.en} (/${inv.slug})` },
      ]),
    ).values(),
  );

  const handleAddAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingAdmin(true);
    try {
      await onAddAdmin({ uid: newUid, email: newEmail, label: newLabel });
      setNewUid('');
      setNewEmail('');
      setNewLabel('');
    } finally {
      setAddingAdmin(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Global Site Configuration */}
      <section className="rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h2 className="font-cormorant text-2xl font-semibold text-stone-900">
              Global Platform Control
            </h2>
            <p className="text-xs text-stone-500">
              Control your public homepage copy, featured invitation, showcase catalog visibility, and public QR sharing toggle.
            </p>
          </div>
          <button
            type="button"
            onClick={onSaveSettings}
            disabled={savingSettings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7E1D1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#641513] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingSettings ? 'Saving...' : 'Save Platform Settings'}</span>
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-stone-700">Platform Brand Name</label>
            <input
              value={settings.brandName}
              onChange={(e) => onChangeSettings({ ...settings, brandName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Hero Eyebrow Label</label>
            <input
              value={settings.heroEyebrow}
              onChange={(e) => onChangeSettings({ ...settings, heroEyebrow: e.target.value })}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-stone-700">Homepage Hero Headline</label>
            <input
              value={settings.heroTitle}
              onChange={(e) => onChangeSettings({ ...settings, heroTitle: e.target.value })}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-stone-700">Homepage Hero Description</label>
            <textarea
              rows={2}
              value={settings.heroDescription}
              onChange={(e) => onChangeSettings({ ...settings, heroDescription: e.target.value })}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Featured Invitation</label>
            <select
              value={settings.featuredSlug}
              onChange={(e) => onChangeSettings({ ...settings, featuredSlug: e.target.value })}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              {featuredChoices.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">
              Global Announcement Banner (optional)
            </label>
            <input
              value={settings.announcementBanner}
              onChange={(e) => onChangeSettings({ ...settings, announcementBanner: e.target.value })}
              placeholder="Leave blank to hide banner"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-6 border-t border-stone-200 pt-4">
          <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
            <input
              type="checkbox"
              checked={settings.showShowcaseCatalog}
              onChange={(e) =>
                onChangeSettings({ ...settings, showShowcaseCatalog: e.target.checked })
              }
              className="accent-[#7E1D1B]"
            />
            <span>Show built-in showcase templates on public homepage</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
            <input
              type="checkbox"
              checked={settings.allowPublicShareButton}
              onChange={(e) =>
                onChangeSettings({ ...settings, allowPublicShareButton: e.target.checked })
              }
              className="accent-[#7E1D1B]"
            />
            <span>Show floating QR &amp; Share button on public invitation pages</span>
          </label>
        </div>
      </section>

      {/* Built-in Showcase Visibility Control */}
      <section className="rounded-xl border border-stone-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-stone-900">
          Built-In Template Visibility ({SHOWCASE_INVITATIONS.length - settings.hiddenShowcaseSlugs.length}/
          {SHOWCASE_INVITATIONS.length} visible)
        </h3>
        <p className="mt-1 text-xs text-stone-500">
          Hide or show individual default showcase invitations on the public homepage and public URLs. Click Save Platform Settings above after toggling.
        </p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {SHOWCASE_INVITATIONS.map((demo) => {
            const isHidden = settings.hiddenShowcaseSlugs.includes(demo.slug);
            return (
              <button
                key={demo.slug}
                type="button"
                onClick={() => toggleHiddenShowcase(demo.slug)}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                  isHidden
                    ? 'border-stone-200 bg-stone-50 text-stone-500'
                    : 'border-emerald-200 bg-emerald-50/50 text-stone-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold">
                    {demo.couple.partner1.en} &amp; {demo.couple.partner2.en}
                  </div>
                  <div className="truncate text-[11px] opacity-75">/{demo.slug}</div>
                </div>
                {isHidden ? (
                  <EyeOff className="h-4 w-4 shrink-0 text-stone-400" />
                ) : (
                  <Eye className="h-4 w-4 shrink-0 text-emerald-700" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Admin Access Control */}
      <section className="rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-[#7E1D1B]" />
          <div>
            <h3 className="text-sm font-semibold text-stone-900">Administrator Access Registry</h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Primary owner <span className="font-mono-tabular font-medium">{BOOTSTRAPPED_ADMIN_EMAIL}</span> always has full control. You can grant additional team members full admin rights using their Firebase Auth UID.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <span>
              <strong>Signed-in Email:</strong> {currentUserEmail || '—'}
            </span>
            <span>
              <strong>Your UID:</strong>{' '}
              <span className="font-mono-tabular select-all">{currentUserUid}</span>
            </span>
          </div>
        </div>

        <form onSubmit={handleAddAdminSubmit} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <div>
            <label className="block text-xs font-medium text-stone-700">Firebase UID *</label>
            <input
              required
              value={newUid}
              onChange={(e) => setNewUid(e.target.value)}
              placeholder="e.g., 9aBcDeFg..."
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-tabular text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Email *</label>
            <input
              required
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="planner@example.com"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Label / Role Note</label>
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Co-planner"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={addingAdmin}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{addingAdmin ? 'Adding...' : 'Add Admin'}</span>
          </button>
        </form>

        <div className="mt-4 divide-y divide-stone-200 rounded-lg border border-stone-200">
          <div className="flex items-center justify-between px-4 py-3 text-xs">
            <div>
              <p className="font-semibold text-stone-900">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
              <p className="text-[11px] text-stone-500">Primary Super-Admin (protected)</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
              <Check className="h-3 w-3" /> Active
            </span>
          </div>
          {admins.map((adm) => (
            <div key={adm.uid} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-stone-900 truncate">
                  {adm.email} {adm.label ? `· ${adm.label}` : ''}
                </p>
                <p className="font-mono-tabular text-[11px] text-stone-500 truncate">UID: {adm.uid}</p>
              </div>
              <button
                type="button"
                onClick={() => onRemoveAdmin(adm.uid)}
                aria-label={`Remove admin ${adm.email}`}
                className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
