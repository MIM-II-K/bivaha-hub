import { useEffect, useState } from 'react';
import { ArrowRight, Check, ExternalLink, Globe2, QrCode, ShieldCheck, Sparkles } from 'lucide-react';
import { SHOWCASE_INVITATIONS, THEME_DESCRIPTORS } from '../data/showcaseCatalog';
import { ImageWithFallback } from '../components/shared/ImageWithFallback';
import { ShareAndQrModal } from '../components/shared/ShareAndQrModal';
import { DEFAULT_PLATFORM_SETTINGS, listPublishedInvitations } from '../services/repository';
import type { Invitation, PlatformSettings } from '../types/invitation';
import { resolveEffectiveInvitation } from '../utils/hostingExpiry';
import { buildInvitationPath, shouldUseCleanRootUrl } from '../utils/urlPaths';

interface PlatformHomeProps {
  onNavigate: (path: string) => void;
}

export function PlatformHome({ onNavigate }: PlatformHomeProps) {
  const [invitations, setInvitations] = useState<Invitation[]>(SHOWCASE_INVITATIONS);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [qrInvitation, setQrInvitation] = useState<Invitation | null>(null);

  useEffect(() => {
    let active = true;
    listPublishedInvitations()
      .then((res) => {
        if (!active) return;
        setSettings(res.settings);
        setInvitations(
          res.invitations.map(
            (inv) => resolveEffectiveInvitation(inv, SHOWCASE_INVITATIONS).invitation,
          ),
        );
        if (res.settings.brandName) {
          document.title = `${res.settings.brandName} — Wedding Invitation Platform`;
        }
        const canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
        if (canonical && typeof window !== 'undefined') {
          canonical.setAttribute('href', `${window.location.origin}/`);
        }
        const ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl && typeof window !== 'undefined') {
          ogUrl.setAttribute('content', `${window.location.origin}/`);
        }
      })
      .catch((err) => {
        console.warn('Could not refresh live catalog:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  const featuredInvitation =
    invitations.find((inv) => inv.slug === settings.featuredSlug) ??
    invitations[0] ??
    SHOWCASE_INVITATIONS[0];

  const hiddenSet = new Set(settings.hiddenShowcaseSlugs);
  const visibleInvitations = invitations.filter((inv) => !hiddenSet.has(inv.slug));

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] font-sans-ui">
      {settings.announcementBanner && (
        <div className="bg-[#7E1D1B] px-4 py-2 text-center text-xs font-medium text-amber-50">
          {settings.announcementBanner}
        </div>
      )}

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 py-2.5 sm:py-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="font-cormorant text-xl sm:text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            {settings.brandName}
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600"
          >
            <a href="#nepali-spotlight" className="hover:text-stone-950 transition-colors whitespace-nowrap shrink-0">
              Featured
            </a>
            <a href="#themes" className="hover:text-stone-950 transition-colors whitespace-nowrap shrink-0">
              Themes
            </a>
            <a href="#capabilities" className="hover:text-stone-950 transition-colors whitespace-nowrap shrink-0">
              Platform
            </a>
            {featuredInvitation && (() => {
              const featuredPath = buildInvitationPath(
                featuredInvitation.slug,
                shouldUseCleanRootUrl(featuredInvitation),
              );
              return (
                <a
                  href={featuredPath}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(featuredPath);
                  }}
                  className="hover:text-stone-950 transition-colors whitespace-nowrap shrink-0"
                >
                  Live Demo
                </a>
              );
            })()}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {featuredInvitation && (
              <button
                type="button"
                onClick={() => setQrInvitation(featuredInvitation)}
                aria-label="Open QR code and share link"
                className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Share &amp; QR</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-7 pb-12 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-20">
          <div className="grid items-stretch gap-7 sm:gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
            <div className="flex flex-col justify-between py-1 sm:py-2">
              <div>
                <p className="text-[11px] sm:text-xs font-medium tracking-widest uppercase text-[#B5492B]">
                  {settings.heroEyebrow}
                </p>
                <h1 className="mt-3 sm:mt-4 font-cormorant text-[2.15rem] sm:text-5xl lg:text-6xl font-semibold leading-[1.06] tracking-tight text-[#1C1917] text-balance">
                  {settings.heroTitle}
                </h1>
                <p className="mt-3.5 sm:mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-stone-600">
                  {settings.heroDescription}
                </p>

                <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                  {featuredInvitation && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          buildInvitationPath(
                            featuredInvitation.slug,
                            shouldUseCleanRootUrl(featuredInvitation),
                          ),
                        )
                      }
                      className="inline-flex min-h-[46px] sm:min-h-0 items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#1C1917] px-6 py-3 text-xs font-semibold tracking-wider uppercase text-white transition hover:bg-stone-800 active:scale-[0.99] whitespace-nowrap"
                    >
                      <span>Explore Featured Invite</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                  <a
                    href="#themes"
                    className="inline-flex min-h-[44px] sm:min-h-0 items-center justify-center gap-2 rounded-xl sm:rounded-lg border border-stone-300 bg-white px-5 py-3 text-xs font-semibold tracking-wider uppercase text-stone-800 transition hover:bg-stone-50 active:scale-[0.99] whitespace-nowrap"
                  >
                    <span>Browse All Themes</span>
                  </a>
                </div>
              </div>

              <div className="mt-7 sm:mt-10 grid grid-cols-3 gap-3 sm:gap-4 border-t border-stone-200 pt-5 sm:pt-6">
                <div>
                  <div className="font-mono-tabular text-xl sm:text-2xl font-semibold text-[#1C1917]">
                    {String(visibleInvitations.length).padStart(2, '0')}
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs text-stone-500">Published Invites</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-xl sm:text-2xl font-semibold text-[#1C1917]">EN · ने</div>
                  <div className="mt-0.5 text-[11px] sm:text-xs text-stone-500">Bilingual Devanagari</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-xl sm:text-2xl font-semibold text-[#1C1917]">RLS</div>
                  <div className="mt-0.5 text-[11px] sm:text-xs text-stone-500">Private RSVP</div>
                </div>
              </div>
            </div>

            {featuredInvitation && (
              <div className="relative flex flex-col">
                <div className="relative h-full min-h-[290px] sm:min-h-[400px] overflow-hidden rounded-2xl sm:rounded-xl border border-stone-200 bg-stone-100">
                  <ImageWithFallback
                    src={featuredInvitation.hero.heroImageUrl}
                    alt={`${featuredInvitation.couple.partner1.en} and ${featuredInvitation.couple.partner2.en}`}
                    eager
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-4 pt-14 sm:p-6 sm:pt-16 text-white">
                    <p className="text-[11px] sm:text-xs tracking-wider uppercase text-amber-200">
                      Featured Invitation
                    </p>
                    <p className="mt-1 font-cormorant text-xl sm:text-2xl font-semibold leading-snug">
                      {featuredInvitation.couple.partner1.en} &amp; {featuredInvitation.couple.partner2.en}
                      {featuredInvitation.couple.partner1.ne && (
                        <span className="ml-2 block sm:inline font-devanagari text-base sm:text-xl">
                          · {featuredInvitation.couple.partner1.ne} र {featuredInvitation.couple.partner2.ne}
                        </span>
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3 sm:gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            buildInvitationPath(
                              featuredInvitation.slug,
                              shouldUseCleanRootUrl(featuredInvitation),
                            ),
                          )
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-white underline underline-offset-4 hover:text-amber-200"
                      >
                        <span>
                          Open{' '}
                          {buildInvitationPath(
                            featuredInvitation.slug,
                            shouldUseCleanRootUrl(featuredInvitation),
                          )}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrInvitation(featuredInvitation)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/40 bg-black/35 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-black/55 active:scale-[0.98]"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Share &amp; QR</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Spotlight: Contemporary Nepali Craft */}
        {featuredInvitation && (
          <section id="nepali-spotlight" className="border-y border-stone-200 bg-[#F3ECE0]/70 py-14">
            <div className="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[0.45fr_0.55fr] lg:items-center">
              <div className="overflow-hidden rounded-xl border border-[#B88A44]/40 bg-[#FDFBF7] p-2">
                <ImageWithFallback
                  src={featuredInvitation.hero.secondaryImageUrl || featuredInvitation.hero.heroImageUrl}
                  alt="Featured wedding venue"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
              </div>

              <div>
                <p className="text-xs font-semibold tracking-widest uppercase text-[#7E1D1B]">
                  Cultural Design Direction
                </p>
                <h2 className="mt-2 font-cormorant text-3xl sm:text-4xl font-semibold text-[#231A16]">
                  Rooted in Nepali architectural craft, tailored for modern weddings.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-stone-700">
                  Built around warm limestone cream, terracotta, burnished gold, and deep sindoor crimson,
                  the Contemporary Nepali theme pairs <span className="font-semibold">Noto Serif Devanagari</span>{' '}
                  with <span className="font-semibold">Cormorant Garamond</span>, respectful Paubha hairline
                  framing, and editable Nepali wedding events including Mehendi, Swayambar, Vivaha, and
                  Priti Bhoj.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `${buildInvitationPath(
                          featuredInvitation.slug,
                          shouldUseCleanRootUrl(featuredInvitation),
                        )}?guest=Shrestha%20Family`,
                      )
                    }
                    className="rounded-lg bg-[#7E1D1B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#641513]"
                  >
                    Preview Personalized Guest Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrInvitation(featuredInvitation)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#B88A44]/60 bg-white px-5 py-2.5 text-xs font-medium text-[#231A16] hover:bg-[#EFE7D9]"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Open QR &amp; WhatsApp Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `${buildInvitationPath(
                          featuredInvitation.slug,
                          shouldUseCleanRootUrl(featuredInvitation),
                        )}?autostart=1`,
                      )
                    }
                    className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-xs font-medium text-[#231A16] hover:bg-stone-50"
                  >
                    Skip Intro
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Published Invitations & Theme Registry Grid */}
        <section id="themes" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-widest uppercase text-[#B5492B]">
                Published Collection
              </p>
              <h2 className="mt-2 font-cormorant text-3xl sm:text-4xl font-semibold text-[#1C1917]">
                Eight distinct architectural &amp; editorial layouts
              </h2>
              <p className="mt-2 text-sm text-stone-600">
                Every theme provides its own layout structure, typographic pairing, decorative SVG geometry,
                and motion cadence.
              </p>
            </div>
            <span className="shrink-0 pb-0.5 text-[11px] font-medium text-stone-500 md:hidden">
              Swipe →
            </span>
          </div>

          {visibleInvitations.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
              <p className="text-sm text-stone-600">
                No public invitations are currently published. Please check back soon.
              </p>
            </div>
          ) : (
            <div className="mt-7 sm:mt-10 flex overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 gap-4 pb-2 md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-6">
              {visibleInvitations.map((sample) => {
                const theme =
                  THEME_DESCRIPTORS.find((t) => t.id === sample.themeId) ?? THEME_DESCRIPTORS[0];
                return (
                  <article
                    key={sample.id}
                    className="flex w-[78vw] max-w-[296px] shrink-0 snap-start md:w-auto md:max-w-none flex-col justify-between rounded-2xl sm:rounded-xl border border-stone-200 bg-white p-4 sm:p-5 transition-colors hover:border-stone-400"
                  >
                    <div>
                      <div className="aspect-[4/3] overflow-hidden rounded-xl sm:rounded-lg bg-stone-100">
                        <ImageWithFallback
                          src={sample.hero.heroImageUrl}
                          alt={`${sample.couple.partner1.en} and ${sample.couple.partner2.en}`}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="mt-4 flex items-center gap-1.5" aria-label="Theme color palette">
                        {theme.palettePreview.map((hex) => (
                          <span
                            key={hex}
                            className="h-3.5 w-3.5 rounded-full border border-stone-300"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                        <span className="ml-2 text-[11px] text-stone-500 truncate">{theme.name}</span>
                      </div>

                      <h3 className="mt-3 font-cormorant text-2xl font-semibold text-[#1C1917]">
                        {sample.couple.partner1.en} &amp; {sample.couple.partner2.en}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-600">
                        {sample.hero.dateDisplay.en || theme.tagline}
                      </p>
                      <p className="mt-2 text-[11px] text-stone-500">{theme.layoutSignature}</p>
                    </div>

                    <div className="mt-4 sm:mt-5 flex items-center justify-between gap-2 border-t border-stone-100 pt-3.5 sm:pt-4">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            buildInvitationPath(sample.slug, shouldUseCleanRootUrl(sample)),
                          )
                        }
                        className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 text-xs font-semibold text-[#7E1D1B] hover:underline"
                      >
                        <span>Open Invite</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrInvitation(sample)}
                        aria-label={`Share and QR code for ${sample.couple.partner1.en} and ${sample.couple.partner2.en}`}
                        className="inline-flex min-h-[44px] min-w-[56px] sm:min-h-0 sm:min-w-0 items-center justify-center gap-1 rounded-lg sm:rounded-md border border-stone-200 px-3 sm:px-2.5 py-1.5 sm:py-1 text-xs sm:text-[11px] font-medium text-stone-700 hover:bg-stone-50 active:scale-[0.98]"
                      >
                        <QrCode className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                        <span>QR</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Platform Capabilities */}
        <section id="capabilities" className="border-t border-stone-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-cormorant text-3xl sm:text-4xl font-semibold text-[#1C1917]">
              Built for couples, planners &amp; privacy
            </h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Globe2,
                  title: 'Bilingual EN & Nepali',
                  desc: 'Dedicated Noto Serif Devanagari rendering, custom cultural events, and guest-side language toggles.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Zero-Leak RSVP Security',
                  desc: 'Guests submit validated RSVPs privately without ever seeing other guest responses.',
                },
                {
                  icon: QrCode,
                  title: 'QR Codes & WhatsApp',
                  desc: 'Generate and download print-ready PNG/SVG QR codes, personalized guest links, and WhatsApp invitations.',
                },
                {
                  icon: Sparkles,
                  title: 'Photos, Videos & Stories',
                  desc: 'Share couple stories, multi-day ceremonies, live countdowns, and responsive photo & video galleries.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="rounded-xl border border-stone-200 p-6">
                    <Icon className="h-5 w-5 text-[#7E1D1B]" />
                    <h3 className="mt-4 text-base font-semibold text-[#1C1917]">{feat.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-stone-600">{feat.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-[#FAF8F4] p-6">
              <div className="flex items-center gap-3">
                <Check className="h-5 w-5 text-emerald-700 shrink-0" />
                <p className="text-sm text-stone-700">
                  Explore every wedding theme or share a personalized invitation link and QR code.
                </p>
              </div>
              <a
                href="#themes"
                className="rounded-lg bg-[#1C1917] px-5 py-2.5 text-xs font-semibold text-white hover:bg-stone-800 whitespace-nowrap"
              >
                View All Themes
              </a>
            </div>
          </div>
        </section>
      </main>

      {qrInvitation && (
        <ShareAndQrModal
          invitation={qrInvitation}
          open={Boolean(qrInvitation)}
          onClose={() => setQrInvitation(null)}
        />
      )}
    </div>
  );
}
