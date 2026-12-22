import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import gsap from 'gsap';
import { ArrowUpRight, Calendar, Clock, MapPin, CheckCircle2 } from 'lucide-react';
import type { ActiveLanguage, ThemeProps } from '../../types/invitation';
import { formatEventDateTime, padTwo } from '../../utils/countdown';
import { sanitizeExternalUrl } from '../../utils/validation';
import { AccessibleLightbox } from '../../components/shared/AccessibleLightbox';
import { AmbientMusicController } from '../../components/shared/AmbientMusicController';
import { hasNepaliContent, pickSecondaryText, pickText } from '../../components/shared/bilingual';
import { ImageWithFallback } from '../../components/shared/ImageWithFallback';
import { useCountdown } from '../../components/shared/useCountdown';
import { useRsvpForm } from '../../components/shared/useRsvpForm';
import { AankhijhyalCorner, DhakaDivider, MandalaGeometryMark } from './NepaliOrnaments';

export function ContemporaryNepaliTheme({
  invitation,
  activeLanguage,
  onChangeLanguage,
  guestNameParam,
  guestTokenParam,
  onSubmitRsvp,
}: ThemeProps) {
  const shouldReduceMotion = useReducedMotion();
  const skipParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [introDismissed, setIntroDismissed] = useState(
    !invitation.hero.introEnabled || Boolean(shouldReduceMotion) || skipParam,
  );
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const introSvgRef = useRef<HTMLDivElement | null>(null);

  const countdown = useCountdown(invitation.eventDateIso);
  const rsvp = useRsvpForm(invitation, onSubmitRsvp, guestNameParam, guestTokenParam);
  const showLanguageSwitcher = hasNepaliContent(invitation);

  useEffect(() => {
    if (introDismissed || shouldReduceMotion || !introSvgRef.current) return;
    try {
      const paths = introSvgRef.current.querySelectorAll('circle, rect, path');
      gsap.fromTo(
        paths,
        { opacity: 0, scale: 0.94, transformOrigin: 'center center' },
        { opacity: 1, scale: 1, duration: 0.9, stagger: 0.08, ease: 'power2.out' },
      );
    } catch {
      // Graceful fallback if GSAP fails
    }
  }, [introDismissed, shouldReduceMotion]);

  const partner1Primary = pickText(invitation.couple.partner1, activeLanguage);
  const partner1Secondary = pickSecondaryText(invitation.couple.partner1, activeLanguage);
  const partner2Primary = pickText(invitation.couple.partner2, activeLanguage);
  const partner2Secondary = pickSecondaryText(invitation.couple.partner2, activeLanguage);

  const safeMapUrl = sanitizeExternalUrl(invitation.venue.mapUrl);
  const heroDate = formatEventDateTime(invitation.eventDateIso, invitation.timezone);

  if (!introDismissed) {
    return (
      <div
        className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-[#F8F3EA] px-4 sm:px-6 py-8 sm:py-12 text-[#231A16]"
        data-testid="nepali-intro-curtain"
      >
        <div className="relative w-full max-w-xl border border-[#B88A44]/45 bg-[#FDFBF7] p-6 sm:p-14 text-center shadow-sm">
          <AankhijhyalCorner className="absolute left-3 top-3" />
          <AankhijhyalCorner className="absolute right-3 top-3 rotate-90" />
          <AankhijhyalCorner className="absolute bottom-3 right-3 rotate-180" />
          <AankhijhyalCorner className="absolute bottom-3 left-3 -rotate-90" />

          <div ref={introSvgRef} className="mx-auto flex justify-center">
            <MandalaGeometryMark className="h-20 w-20 sm:h-24 sm:w-24" />
          </div>

          <p className="mt-5 sm:mt-6 font-devanagari text-base tracking-wide text-[#7E1D1B]">
            {invitation.hero.introTitle.ne || 'शुभ विवाह निमन्त्रणा'}
          </p>
          <p className="mt-1 font-sans-ui text-xs tracking-[0.22em] uppercase text-[#5C493F]">
            {invitation.hero.introTitle.en}
          </p>

          <h1 className="mt-5 sm:mt-6 font-cormorant text-4xl sm:text-5xl font-semibold tracking-tight text-[#231A16] text-balance">
            <span className="whitespace-nowrap">{invitation.couple.partner1.en}</span>{' '}
            <span className="text-[#B5492B]">&amp;</span>{' '}
            <span className="whitespace-nowrap">{invitation.couple.partner2.en}</span>
          </h1>
          {invitation.couple.partner1.ne && (
            <p className="mt-2 font-devanagari text-xl sm:text-2xl text-[#7E1D1B]">
              {invitation.couple.partner1.ne} र {invitation.couple.partner2.ne}
            </p>
          )}

          {guestNameParam && (
            <p className="mt-5 font-sans-ui text-sm text-[#2D4F3E]">
              Warmly addressed to <span className="font-semibold">{guestNameParam}</span>
            </p>
          )}

          <div className="mt-8 sm:mt-9 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setIntroDismissed(true)}
              className="min-h-[48px] sm:min-h-0 rounded-lg sm:rounded-md bg-[#7E1D1B] px-7 py-3 font-sans-ui text-xs font-semibold tracking-widest uppercase text-[#FDFBF7] transition hover:bg-[#641513] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7E1D1B] whitespace-nowrap"
            >
              Open Invitation
            </button>
            <button
              type="button"
              onClick={() => setIntroDismissed(true)}
              className="min-h-[44px] sm:min-h-0 rounded-lg sm:rounded-md border border-[#B88A44]/50 px-5 py-3 font-sans-ui text-xs font-medium text-[#5C493F] transition hover:bg-[#EFE7D9] active:scale-[0.99] whitespace-nowrap"
            >
              Skip Intro
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#F8F3EA] text-[#231A16] selection:bg-[#7E1D1B] selection:text-[#FDFBF7]"
      data-theme="contemporary-nepali"
    >
      {/* Subtle Cultural Masthead Bar */}
      <header className="sticky top-0 z-30 border-b border-[#B88A44]/25 bg-[#F8F3EA]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3.5 py-2 sm:px-8 sm:py-3.5">
          <a
            href="#top"
            className="font-cormorant text-base sm:text-xl font-semibold tracking-tight text-[#7E1D1B] whitespace-nowrap truncate max-w-[130px] sm:max-w-none"
          >
            {invitation.couple.partner1.en.split(' ')[0]} &amp;{' '}
            {invitation.couple.partner2.en.split(' ')[0]}
          </a>

          <nav
            aria-label="Invitation sections"
            className="hidden md:flex items-center gap-6 font-sans-ui text-xs font-medium tracking-wider uppercase text-[#5C493F]"
          >
            {invitation.story.enabled && (
              <a href="#story" className="hover:text-[#7E1D1B] transition-colors whitespace-nowrap">
                Story
              </a>
            )}
            <a href="#events" className="hover:text-[#7E1D1B] transition-colors whitespace-nowrap">
              Ceremonies
            </a>
            <a href="#gallery" className="hover:text-[#7E1D1B] transition-colors whitespace-nowrap">
              Gallery
            </a>
            <a href="#venue" className="hover:text-[#7E1D1B] transition-colors whitespace-nowrap">
              Venue
            </a>
            {invitation.rsvpSettings.enabled && (
              <a href="#rsvp" className="hover:text-[#7E1D1B] transition-colors whitespace-nowrap">
                RSVP
              </a>
            )}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {showLanguageSwitcher && (
              <div
                role="group"
                aria-label="Invitation language"
                className="inline-flex rounded-lg border border-[#B88A44]/40 bg-[#EFE7D9]/80 p-0.5 font-sans-ui text-[11px] sm:text-xs"
              >
                {(
                  [
                    { id: 'bilingual', label: 'EN / ने' },
                    { id: 'en', label: 'EN' },
                    { id: 'ne', label: 'नेपाली' },
                  ] as { id: ActiveLanguage; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeLanguage(opt.id)}
                    aria-pressed={activeLanguage === opt.id}
                    className={`min-h-[34px] sm:min-h-0 rounded-md px-2 sm:px-2.5 py-1 transition-colors whitespace-nowrap ${
                      activeLanguage === opt.id
                        ? 'bg-[#7E1D1B] text-[#FDFBF7] font-medium'
                        : 'text-[#5C493F] hover:text-[#231A16]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            <AmbientMusicController music={invitation.music} variant="nepali" />
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero — Asymmetric Paubha-Framed Architectural Split */}
        <section className="mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-8 sm:pt-10 sm:pb-16 lg:pt-14 lg:pb-20">
          {guestNameParam && (
            <div className="mb-8 border-b border-[#B88A44]/30 pb-4 text-center sm:text-left">
              <p className="font-sans-ui text-sm text-[#2D4F3E]">
                {activeLanguage === 'ne'
                  ? `सादर निमन्त्रणा: ${guestNameParam}`
                  : `With warm regards to ${guestNameParam}`}
              </p>
            </div>
          )}

          <div className="grid items-stretch gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-between py-2"
            >
              <div>
                <div className="flex items-center gap-3">
                  <MandalaGeometryMark className="h-9 w-9 shrink-0" stroke="#B5492B" />
                  <span className="font-sans-ui text-xs tracking-[0.2em] uppercase text-[#7E1D1B]">
                    {pickText(invitation.hero.dateDisplay, activeLanguage)}
                  </span>
                </div>

                {pickSecondaryText(invitation.hero.dateDisplay, activeLanguage) && (
                  <p className="mt-1.5 pl-12 font-devanagari text-sm text-[#5C493F]">
                    {pickSecondaryText(invitation.hero.dateDisplay, activeLanguage)}
                  </p>
                )}

                <h1
                  className={`mt-8 ${
                    activeLanguage === 'ne' ? 'font-devanagari leading-[1.3]' : 'font-cormorant leading-[1.06]'
                  } text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#231A16] text-balance`}
                >
                  {partner1Primary}
                  <span className="mx-3 font-cormorant italic text-[#B5492B]">&amp;</span>
                  {partner2Primary}
                </h1>

                {(partner1Secondary || partner2Secondary) && (
                  <p className="mt-3 font-devanagari text-2xl sm:text-3xl font-medium leading-[1.45] text-[#7E1D1B]">
                    {partner1Secondary} <span className="mx-1.5 text-[#B88A44]">र</span> {partner2Secondary}
                  </p>
                )}

                <p className="mt-6 font-sans-ui text-sm font-medium text-[#2D4F3E]">
                  {pickText(invitation.couple.parentsNote, activeLanguage)}
                </p>
                {pickSecondaryText(invitation.couple.parentsNote, activeLanguage) && (
                  <p className="mt-1 font-devanagari text-sm leading-relaxed text-[#5C493F]">
                    {pickSecondaryText(invitation.couple.parentsNote, activeLanguage)}
                  </p>
                )}

                <div className="my-7">
                  <DhakaDivider />
                </div>

                <p
                  className={`${
                    activeLanguage === 'ne' ? 'font-devanagari leading-[1.8]' : 'font-source-serif leading-[1.75]'
                  } max-w-xl text-base sm:text-lg text-[#3A2D27]`}
                >
                  {pickText(invitation.hero.invitationWording, activeLanguage)}
                </p>

                {pickSecondaryText(invitation.hero.invitationWording, activeLanguage) && (
                  <p className="mt-3 max-w-xl font-devanagari text-sm leading-[1.8] text-[#5C493F]">
                    {pickSecondaryText(invitation.hero.invitationWording, activeLanguage)}
                  </p>
                )}
              </div>

              <div className="mt-7 sm:mt-9 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-4">
                {invitation.rsvpSettings.enabled && (
                  <a
                    href="#rsvp"
                    className="inline-flex min-h-[48px] sm:min-h-0 items-center justify-center rounded-lg sm:rounded-md bg-[#7E1D1B] px-6 py-3 font-sans-ui text-xs font-semibold tracking-widest uppercase text-[#FDFBF7] transition hover:bg-[#641513] active:scale-[0.99] whitespace-nowrap"
                  >
                    {activeLanguage === 'ne' ? 'उपस्थिति पठाउनुहोस्' : 'Confirm Attendance'}
                  </a>
                )}
                <a
                  href="#events"
                  className="inline-flex min-h-[44px] sm:min-h-0 items-center justify-center rounded-lg sm:rounded-md border border-[#B88A44]/60 px-6 py-3 font-sans-ui text-xs font-semibold tracking-widest uppercase text-[#231A16] transition hover:bg-[#EFE7D9] active:scale-[0.99] whitespace-nowrap"
                >
                  {activeLanguage === 'ne' ? 'कार्यक्रम तालिका' : 'View Ceremonies'}
                </a>
              </div>
            </motion.div>

            {/* Paubha-inspired double hairline framed hero portrait */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex flex-col"
            >
              <div className="relative h-full min-h-[300px] sm:min-h-[420px] border border-[#7E1D1B]/35 bg-[#EFE7D9] p-2.5 sm:p-4">
                <div className="relative h-full w-full overflow-hidden border border-[#B88A44]/55">
                  <ImageWithFallback
                    src={invitation.hero.heroImageUrl}
                    alt={`${invitation.couple.partner1.en} and ${invitation.couple.partner2.en}`}
                    eager
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <AankhijhyalCorner className="pointer-events-none absolute left-1.5 top-1.5" />
                <AankhijhyalCorner className="pointer-events-none absolute bottom-1.5 right-1.5 rotate-180" />
              </div>
              <p className="mt-2.5 text-center sm:text-right font-sans-ui text-xs text-[#5C493F]">
                {pickText(invitation.venue.name, activeLanguage)} · {invitation.venue.coordinatesLabel}
              </p>
            </motion.div>
          </div>
        </section>

        {/* Live Countdown Strip */}
        <section
          aria-label="Wedding countdown"
          className="border-y border-[#B88A44]/30 bg-[#EFE7D9]/65 py-8 sm:py-10"
        >
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:gap-8 px-4 sm:px-8 md:flex-row">
            <div className="text-center md:text-left">
              <p className="font-sans-ui text-xs tracking-[0.2em] uppercase text-[#7E1D1B]">
                {activeLanguage === 'ne' ? 'शुभ घडीको प्रतीक्षा' : 'Counting Down Together'}
              </p>
              <p className="mt-1 font-cormorant text-2xl sm:text-3xl font-semibold text-[#231A16]">
                {countdown.isPast
                  ? 'The celebrations have arrived'
                  : `${heroDate.dateLabel} · ${heroDate.timeLabel}`}
              </p>
              <p className="mt-0.5 font-sans-ui text-xs text-[#5C493F]">
                Time zone: {invitation.timezone}
              </p>
            </div>

            <div className="grid w-full max-w-md md:w-auto md:max-w-none grid-cols-4 gap-2 sm:gap-5">
              {[
                { label: activeLanguage === 'ne' ? 'दिन' : 'Days', val: countdown.days },
                { label: activeLanguage === 'ne' ? 'घण्टा' : 'Hours', val: padTwo(countdown.hours) },
                { label: activeLanguage === 'ne' ? 'मिनेट' : 'Minutes', val: padTwo(countdown.minutes) },
                { label: activeLanguage === 'ne' ? 'सेकेन्ड' : 'Seconds', val: padTwo(countdown.seconds) },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="border border-[#B88A44]/40 bg-[#FDFBF7] px-2 py-2.5 text-center sm:min-w-[84px] sm:px-4 sm:py-3"
                >
                  <div className="font-mono-tabular text-xl sm:text-3xl font-medium text-[#7E1D1B]">
                    {unit.val}
                  </div>
                  <div className="mt-1 font-sans-ui text-[10px] sm:text-[11px] tracking-wider uppercase text-[#5C493F]">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Couple Story */}
        {invitation.story.enabled && invitation.story.chapters.length > 0 && (
          <section id="story" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[0.42fr_0.58fr]">
              <div>
                <p className="font-sans-ui text-xs tracking-[0.2em] uppercase text-[#B5492B]">
                  {activeLanguage === 'ne' ? 'हाम्रो यात्रा' : 'Our Story'}
                </p>
                <h2 className="mt-2 font-cormorant text-3xl sm:text-4xl font-semibold text-[#231A16] text-balance">
                  {pickText(invitation.story.title, activeLanguage)}
                </h2>
                {pickSecondaryText(invitation.story.title, activeLanguage) && (
                  <p className="mt-2 font-devanagari text-lg text-[#7E1D1B]">
                    {pickSecondaryText(invitation.story.title, activeLanguage)}
                  </p>
                )}
                {invitation.hero.secondaryImageUrl && (
                  <div className="mt-6 overflow-hidden border border-[#B88A44]/35 bg-[#EFE7D9] p-2">
                    <ImageWithFallback
                      src={invitation.hero.secondaryImageUrl}
                      alt="Heritage wedding courtyard"
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="divide-y divide-[#B88A44]/25 border-t border-b border-[#B88A44]/25">
                {invitation.story.chapters.map((chapter) => (
                  <article key={chapter.id} className="py-7">
                    <p className="font-sans-ui text-xs font-semibold tracking-widest uppercase text-[#2D4F3E]">
                      {chapter.year}
                    </p>
                    <h3 className="mt-2 font-cormorant text-2xl font-semibold text-[#231A16]">
                      {pickText(chapter.title, activeLanguage)}
                    </h3>
                    {pickSecondaryText(chapter.title, activeLanguage) && (
                      <p className="mt-1 font-devanagari text-base text-[#7E1D1B]">
                        {pickSecondaryText(chapter.title, activeLanguage)}
                      </p>
                    )}
                    <p className="mt-3 font-source-serif text-base leading-[1.75] text-[#3A2D27]">
                      {pickText(chapter.body, activeLanguage)}
                    </p>
                    {pickSecondaryText(chapter.body, activeLanguage) && (
                      <p className="mt-2 font-devanagari text-sm leading-[1.8] text-[#5C493F]">
                        {pickSecondaryText(chapter.body, activeLanguage)}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Wedding Ceremonies & Events */}
        <section id="events" className="border-t border-[#B88A44]/25 bg-[#F3ECE0] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-sans-ui text-xs tracking-[0.2em] uppercase text-[#B5492B]">
                {activeLanguage === 'ne' ? 'वैवाहिक कार्यक्रमहरू' : 'Ceremonies & Gatherings'}
              </p>
              <h2 className="mt-2 font-cormorant text-3xl sm:text-4xl font-semibold text-[#231A16]">
                {activeLanguage === 'ne' ? 'शुभ समारोह तालिका' : 'Order of Celebrations'}
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {invitation.events.map((ev, idx) => {
                const formatted = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
                return (
                  <article
                    key={ev.id}
                    className="flex flex-col justify-between border border-[#B88A44]/40 bg-[#FDFBF7] p-6 sm:p-7"
                  >
                    <div>
                      <div className="flex items-center justify-between border-b border-[#B88A44]/20 pb-3">
                        <span className="font-mono-tabular text-xs font-medium text-[#7E1D1B]">
                          0{idx + 1}
                        </span>
                        <span className="font-sans-ui text-xs text-[#5C493F]">
                          {formatted.weekdayLabel}
                        </span>
                      </div>

                      <h3 className="mt-5 font-cormorant text-2xl font-semibold leading-snug text-[#231A16]">
                        {pickText(ev.title, activeLanguage)}
                      </h3>
                      {pickSecondaryText(ev.title, activeLanguage) && (
                        <p className="mt-1 font-devanagari text-base font-medium leading-[1.45] text-[#7E1D1B]">
                          {pickSecondaryText(ev.title, activeLanguage)}
                        </p>
                      )}

                      <dl className="mt-5 space-y-2.5 font-sans-ui text-xs text-[#3A2D27]">
                        <div className="flex items-start gap-2">
                          <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B5492B]" />
                          <span>{formatted.dateLabel}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B5492B]" />
                          <span>{formatted.timeLabel}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B5492B]" />
                          <span>
                            {ev.venueName}
                            {ev.venueAddress ? ` · ${ev.venueAddress}` : ''}
                          </span>
                        </div>
                      </dl>

                      <p className="mt-5 font-source-serif text-sm leading-relaxed text-[#4A3B33]">
                        {pickText(ev.description, activeLanguage)}
                      </p>
                      {pickSecondaryText(ev.description, activeLanguage) && (
                        <p className="mt-2 font-devanagari text-xs leading-relaxed text-[#5C493F]">
                          {pickSecondaryText(ev.description, activeLanguage)}
                        </p>
                      )}
                    </div>

                    {ev.dressCode && (
                      <div className="mt-6 border-t border-[#B88A44]/20 pt-3 font-sans-ui text-xs text-[#2D4F3E]">
                        Attire: {ev.dressCode}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Gallery */}
        {invitation.gallery.length > 0 && (
          <section id="gallery" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-sans-ui text-xs tracking-[0.2em] uppercase text-[#B5492B]">
                  {activeLanguage === 'ne' ? 'तस्बिर संग्रह' : 'Courtyard & Moments'}
                </p>
                <h2 className="mt-2 font-cormorant text-3xl sm:text-4xl font-semibold text-[#231A16]">
                  {activeLanguage === 'ne' ? 'हाम्रा सम्झनाहरू' : 'Photographic Folio'}
                </h2>
              </div>
              <p className="font-sans-ui text-xs text-[#5C493F]">
                Select any frame to open fullscreen lightbox
              </p>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {invitation.gallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`Open gallery photo: ${pickText(item.caption, activeLanguage) || `Frame ${idx + 1}`}`}
                  className="group relative overflow-hidden border border-[#B88A44]/35 bg-[#EFE7D9] p-2 text-left transition-colors hover:border-[#7E1D1B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7E1D1B]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    {item.mediaType === 'video' ? (
                      <video
                        src={item.url}
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageWithFallback
                        src={item.url}
                        alt={pickText(item.caption, activeLanguage) || `Gallery image ${idx + 1}`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    )}
                  </div>
                  {pickText(item.caption, activeLanguage) && (
                    <p className="mt-2.5 px-1 pb-1 font-source-serif text-sm text-[#3A2D27]">
                      {pickText(item.caption, activeLanguage)}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Venue & Directions + RSVP Grid */}
        <section
          id="venue"
          className="border-t border-[#B88A44]/25 bg-[#EFE7D9]/55 py-16 lg:py-20"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
            {/* Venue Card */}
            <div className="border border-[#B88A44]/40 bg-[#FDFBF7] p-7 sm:p-9">
              <p className="font-sans-ui text-xs tracking-[0.2em] uppercase text-[#B5492B]">
                {activeLanguage === 'ne' ? 'स्थान तथा मार्गनिर्देशन' : 'Venue & Arrival'}
              </p>
              <h2 className="mt-2 font-cormorant text-3xl font-semibold text-[#231A16]">
                {pickText(invitation.venue.name, activeLanguage)}
              </h2>
              {pickSecondaryText(invitation.venue.name, activeLanguage) && (
                <p className="mt-1 font-devanagari text-base text-[#7E1D1B]">
                  {pickSecondaryText(invitation.venue.name, activeLanguage)}
                </p>
              )}

              <p className="mt-4 font-sans-ui text-sm font-medium text-[#3A2D27]">
                {pickText(invitation.venue.address, activeLanguage)}
              </p>
              {pickSecondaryText(invitation.venue.address, activeLanguage) && (
                <p className="mt-1 font-devanagari text-sm text-[#5C493F]">
                  {pickSecondaryText(invitation.venue.address, activeLanguage)}
                </p>
              )}

              <div className="my-6">
                <DhakaDivider />
              </div>

              <p className="font-source-serif text-base leading-relaxed text-[#3A2D27]">
                {pickText(invitation.venue.directions, activeLanguage)}
              </p>
              {pickSecondaryText(invitation.venue.directions, activeLanguage) && (
                <p className="mt-2 font-devanagari text-sm leading-relaxed text-[#5C493F]">
                  {pickSecondaryText(invitation.venue.directions, activeLanguage)}
                </p>
              )}

              {safeMapUrl && (
                <div className="mt-7">
                  <a
                    href={safeMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-md border border-[#7E1D1B] px-5 py-2.5 font-sans-ui text-xs font-semibold tracking-wider uppercase text-[#7E1D1B] transition-colors hover:bg-[#7E1D1B] hover:text-white"
                  >
                    <span>Open Directions in Maps</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              )}
            </div>

            {/* RSVP Form */}
            {invitation.rsvpSettings.enabled && (
              <div
                id="rsvp"
                className="relative border border-[#7E1D1B]/35 bg-[#FDFBF7] p-7 sm:p-9"
              >
                <AankhijhyalCorner className="pointer-events-none absolute right-2 top-2 rotate-90" />

                <p className="font-sans-ui text-xs tracking-[0.2em] uppercase text-[#7E1D1B]">
                  {activeLanguage === 'ne' ? 'उपस्थिति पुष्टि' : 'R.S.V.P.'}
                </p>
                <h2 className="mt-2 font-cormorant text-3xl font-semibold text-[#231A16]">
                  {activeLanguage === 'ne' ? 'हजुरको उपस्थिति पक्का गर्नुहोस्' : 'Kindly Reply'}
                </h2>
                <p className="mt-2 font-source-serif text-sm text-[#5C493F]">
                  {pickText(invitation.rsvpSettings.customPrompt, activeLanguage)}
                </p>

                {rsvp.submitted ? (
                  <div
                    role="status"
                    className="mt-6 border border-[#2D4F3E]/40 bg-[#2D4F3E]/5 p-6"
                  >
                    <div className="flex items-center gap-2.5 text-[#2D4F3E]">
                      <CheckCircle2 className="h-5 w-5" />
                      <h3 className="font-cormorant text-2xl font-semibold">
                        Thank you, {rsvp.submitted.guestName}
                      </h3>
                    </div>
                    <p className="mt-2 font-sans-ui text-sm text-[#3A2D27]">
                      Your response ({rsvp.submitted.attendance}, party of{' '}
                      {rsvp.submitted.guestCount}) has been recorded warmly.
                    </p>
                    <button
                      type="button"
                      onClick={rsvp.resetForm}
                      className="mt-4 rounded-md border border-[#2D4F3E]/40 px-4 py-2 font-sans-ui text-xs font-medium text-[#2D4F3E] hover:bg-[#2D4F3E]/10"
                    >
                      Submit Another Response
                    </button>
                  </div>
                ) : (
                  <form onSubmit={rsvp.handleSubmit} noValidate className="mt-6 space-y-5">
                    <div>
                      <label
                        htmlFor="nep-rsvp-name"
                        className="block font-sans-ui text-xs font-medium text-[#3A2D27]"
                      >
                        Full Name *
                      </label>
                      <input
                        id="nep-rsvp-name"
                        type="text"
                        required
                        value={rsvp.guestName}
                        onChange={(e) => rsvp.setGuestName(e.target.value)}
                        placeholder="e.g., Sita & Bikram Shrestha"
                        className="mt-1.5 min-h-[46px] sm:min-h-0 w-full rounded-lg sm:rounded-md border border-[#B88A44]/50 bg-white px-3.5 py-2.5 font-sans-ui text-base sm:text-sm focus:border-[#7E1D1B] focus:outline-none"
                      />
                      {rsvp.errors.guestName && (
                        <p className="mt-1 text-xs text-[#7E1D1B]">{rsvp.errors.guestName}</p>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="nep-rsvp-email"
                          className="block font-sans-ui text-xs font-medium text-[#3A2D27]"
                        >
                          Email Address
                        </label>
                        <input
                          id="nep-rsvp-email"
                          type="email"
                          value={rsvp.email}
                          onChange={(e) => rsvp.setEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="mt-1.5 min-h-[46px] sm:min-h-0 w-full rounded-lg sm:rounded-md border border-[#B88A44]/50 bg-white px-3.5 py-2.5 font-sans-ui text-base sm:text-sm focus:border-[#7E1D1B] focus:outline-none"
                        />
                        {rsvp.errors.email && (
                          <p className="mt-1 text-xs text-[#7E1D1B]">{rsvp.errors.email}</p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="nep-rsvp-phone"
                          className="block font-sans-ui text-xs font-medium text-[#3A2D27]"
                        >
                          Phone / WhatsApp
                        </label>
                        <input
                          id="nep-rsvp-phone"
                          type="tel"
                          value={rsvp.phone}
                          onChange={(e) => rsvp.setPhone(e.target.value)}
                          placeholder="+977 98..."
                          className="mt-1.5 min-h-[46px] sm:min-h-0 w-full rounded-lg sm:rounded-md border border-[#B88A44]/50 bg-white px-3.5 py-2.5 font-sans-ui text-base sm:text-sm focus:border-[#7E1D1B] focus:outline-none"
                        />
                        {rsvp.errors.phone && (
                          <p className="mt-1 text-xs text-[#7E1D1B]">{rsvp.errors.phone}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="nep-rsvp-attendance"
                          className="block font-sans-ui text-xs font-medium text-[#3A2D27]"
                        >
                          Will you attend?
                        </label>
                        <select
                          id="nep-rsvp-attendance"
                          value={rsvp.attendance}
                          onChange={(e) =>
                            rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')
                          }
                          className="mt-1.5 min-h-[46px] sm:min-h-0 w-full rounded-lg sm:rounded-md border border-[#B88A44]/50 bg-white px-3.5 py-2.5 font-sans-ui text-base sm:text-sm focus:border-[#7E1D1B] focus:outline-none"
                        >
                          <option value="attending">Joyfully Attending</option>
                          <option value="declining">Respectfully Declining</option>
                          <option value="pending">Confirming Shortly</option>
                        </select>
                      </div>

                      {rsvp.attendance === 'attending' && (
                        <div>
                          <label
                            htmlFor="nep-rsvp-count"
                            className="block font-sans-ui text-xs font-medium text-[#3A2D27]"
                          >
                            Number of Guests (Max {invitation.rsvpSettings.maxPartySize})
                          </label>
                          <input
                            id="nep-rsvp-count"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={invitation.rsvpSettings.maxPartySize}
                            value={rsvp.guestCount}
                            onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                            className="mt-1.5 min-h-[46px] sm:min-h-0 w-full rounded-lg sm:rounded-md border border-[#B88A44]/50 bg-white px-3.5 py-2.5 font-sans-ui text-base sm:text-sm focus:border-[#7E1D1B] focus:outline-none"
                          />
                          {rsvp.errors.guestCount && (
                            <p className="mt-1 text-xs text-[#7E1D1B]">{rsvp.errors.guestCount}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {rsvp.attendance === 'attending' && invitation.events.length > 0 && (
                      <fieldset>
                        <legend className="font-sans-ui text-xs font-medium text-[#3A2D27]">
                          Ceremonies Attending
                        </legend>
                        <div className="mt-2 space-y-1.5">
                          {invitation.events.map((ev) => (
                            <label
                              key={ev.id}
                              className="flex min-h-[44px] sm:min-h-0 cursor-pointer items-center gap-3 rounded-lg border border-[#B88A44]/25 bg-[#F8F3EA]/50 px-3 py-2 sm:border-0 sm:bg-transparent sm:p-0 font-sans-ui text-sm sm:text-xs text-[#3A2D27]"
                            >
                              <input
                                type="checkbox"
                                checked={rsvp.attendingEvents.includes(ev.id)}
                                onChange={() => rsvp.toggleEvent(ev.id)}
                                className="h-5 w-5 sm:h-4 sm:w-4 accent-[#7E1D1B]"
                              />
                              <span>{pickText(ev.title, activeLanguage)}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )}

                    {rsvp.attendance === 'attending' &&
                      invitation.rsvpSettings.askMealPreference &&
                      invitation.rsvpSettings.mealOptions.length > 0 && (
                        <div>
                          <label
                            htmlFor="nep-rsvp-meal"
                            className="block font-sans-ui text-xs font-medium text-[#3A2D27]"
                          >
                            Hospitality & Meal Preference
                          </label>
                          <select
                            id="nep-rsvp-meal"
                            value={rsvp.mealPreference}
                            onChange={(e) => rsvp.setMealPreference(e.target.value)}
                            className="mt-1.5 min-h-[46px] sm:min-h-0 w-full rounded-lg sm:rounded-md border border-[#B88A44]/50 bg-white px-3.5 py-2.5 font-sans-ui text-base sm:text-sm focus:border-[#7E1D1B] focus:outline-none"
                          >
                            {invitation.rsvpSettings.mealOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                    <div>
                      <label
                        htmlFor="nep-rsvp-message"
                        className="block font-sans-ui text-xs font-medium text-[#3A2D27]"
                      >
                        Blessings or Dietary Notes
                      </label>
                      <textarea
                        id="nep-rsvp-message"
                        rows={3}
                        value={rsvp.message}
                        onChange={(e) => rsvp.setMessage(e.target.value)}
                        placeholder="Share a warm note for Aarav & Prisha..."
                        className="mt-1.5 w-full rounded-lg sm:rounded-md border border-[#B88A44]/50 bg-white px-3.5 py-2.5 font-sans-ui text-base sm:text-sm focus:border-[#7E1D1B] focus:outline-none"
                      />
                    </div>

                    {rsvp.submitError && (
                      <p role="alert" className="text-xs font-medium text-[#7E1D1B]">
                        {rsvp.submitError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={rsvp.submitting}
                      className="min-h-[48px] w-full rounded-lg sm:rounded-md bg-[#7E1D1B] px-6 py-3 font-sans-ui text-xs font-semibold tracking-widest uppercase text-[#FDFBF7] transition hover:bg-[#641513] active:scale-[0.99] disabled:opacity-60"
                    >
                      {rsvp.submitting ? 'Sending RSVP...' : 'Send Confirmation'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Closing Blessing */}
        <footer className="border-t border-[#B88A44]/30 bg-[#F8F3EA] py-16 text-center px-5">
          <div className="mx-auto max-w-2xl">
            <MandalaGeometryMark className="mx-auto h-14 w-14" stroke="#B5492B" />
            <h2 className="mt-5 font-cormorant text-3xl sm:text-4xl font-semibold text-[#231A16]">
              {pickText(invitation.closing.title, activeLanguage)}
            </h2>
            {pickSecondaryText(invitation.closing.title, activeLanguage) && (
              <p className="mt-1 font-devanagari text-lg text-[#7E1D1B]">
                {pickSecondaryText(invitation.closing.title, activeLanguage)}
              </p>
            )}
            <p className="mt-4 font-source-serif text-base leading-relaxed text-[#3A2D27]">
              {pickText(invitation.closing.message, activeLanguage)}
            </p>
            {pickSecondaryText(invitation.closing.message, activeLanguage) && (
              <p className="mt-2 font-devanagari text-sm leading-relaxed text-[#5C493F]">
                {pickSecondaryText(invitation.closing.message, activeLanguage)}
              </p>
            )}
            <p className="mt-6 font-cormorant text-xl italic text-[#7E1D1B]">
              {pickText(invitation.closing.signOff, activeLanguage)}
            </p>
          </div>
        </footer>
      </main>

      <AccessibleLightbox
        items={invitation.gallery}
        activeIndex={lightboxIndex}
        activeLanguage={activeLanguage}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(next) => setLightboxIndex(next)}
      />
    </div>
  );
}
