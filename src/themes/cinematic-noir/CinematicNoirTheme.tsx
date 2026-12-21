import { useState } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { ThemeProps } from '../../types/invitation';
import { formatEventDateTime, padTwo } from '../../utils/countdown';
import { sanitizeExternalUrl } from '../../utils/validation';
import { AccessibleLightbox } from '../../components/shared/AccessibleLightbox';
import { AmbientMusicController } from '../../components/shared/AmbientMusicController';
import { pickText } from '../../components/shared/bilingual';
import { ImageWithFallback } from '../../components/shared/ImageWithFallback';
import { useCountdown } from '../../components/shared/useCountdown';
import { useRsvpForm } from '../../components/shared/useRsvpForm';

export function CinematicNoirTheme({
  invitation,
  activeLanguage,
  guestNameParam,
  guestTokenParam,
  onSubmitRsvp,
}: ThemeProps) {
  const skipParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';
  const [curtainOpen, setCurtainOpen] = useState(!invitation.hero.introEnabled || skipParam);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const countdown = useCountdown(invitation.eventDateIso);
  const rsvp = useRsvpForm(invitation, onSubmitRsvp, guestNameParam, guestTokenParam);
  const safeMapUrl = sanitizeExternalUrl(invitation.venue.mapUrl);

  if (!curtainOpen) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0A09] px-6 text-[#F4EFE6]">
        <p className="font-mono-tabular text-xs tracking-[0.35em] uppercase text-[#E5C07B]">
          {pickText(invitation.hero.introTitle, activeLanguage) || 'Evening Feature'}
        </p>
        <h1 className="mt-5 font-bodoni text-4xl sm:text-6xl italic text-center">
          {pickText(invitation.couple.partner1, activeLanguage)} &amp;{' '}
          {pickText(invitation.couple.partner2, activeLanguage)}
        </h1>
        <div className="mt-9 flex gap-4">
          <button
            type="button"
            onClick={() => setCurtainOpen(true)}
            className="border border-[#E5C07B] bg-[#E5C07B] px-7 py-3 text-xs font-semibold tracking-widest uppercase text-[#0B0A09] hover:bg-[#F0D093]"
          >
            Enter Screening
          </button>
          <button
            type="button"
            onClick={() => setCurtainOpen(true)}
            className="border border-white/25 px-5 py-3 text-xs text-white/75 hover:text-white"
          >
            Skip
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0A09] text-[#F4EFE6] font-sans-ui" data-theme="cinematic-noir">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="font-bodoni text-lg italic text-[#E5C07B]">
            {invitation.couple.partner1.en.split(' ')[0]} &amp; {invitation.couple.partner2.en.split(' ')[0]}
          </span>
          <nav className="hidden sm:flex gap-6 text-xs tracking-widest uppercase text-white/65">
            <a href="#reels" className="hover:text-[#E5C07B]">Reels</a>
            <a href="#stills" className="hover:text-[#E5C07B]">Stills</a>
            <a href="#rsvp" className="hover:text-[#E5C07B]">RSVP</a>
          </nav>
          <AmbientMusicController music={invitation.music} variant="dark" />
        </div>
      </header>

      <main>
        {/* Widescreen Noir Hero */}
        <section className="relative mx-auto max-w-6xl px-6 pt-10 pb-16">
          <div className="relative overflow-hidden border border-white/15 bg-black">
            <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
              <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[540px]">
                <ImageWithFallback
                  src={invitation.hero.heroImageUrl}
                  alt="Candlelit noir portrait"
                  eager
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-[#0B0A09]" />
              </div>

              <div className="flex flex-col justify-center p-8 sm:p-12">
                <p className="font-mono-tabular text-xs tracking-[0.28em] uppercase text-[#E5C07B]">
                  {pickText(invitation.hero.dateDisplay, activeLanguage)}
                </p>
                {guestNameParam && (
                  <p className="mt-3 text-xs text-white/65">Reserved for {guestNameParam}</p>
                )}
                <h1 className="mt-5 font-bodoni text-3xl sm:text-4xl xl:text-[2.75rem] leading-[1.12] text-balance">
                  <span className="block">{pickText(invitation.couple.partner1, activeLanguage)}</span>
                  <span className="block italic text-[#E5C07B] my-0.5">&amp;</span>
                  <span className="block">{pickText(invitation.couple.partner2, activeLanguage)}</span>
                </h1>
                <p className="mt-6 text-sm leading-relaxed text-white/75">
                  {pickText(invitation.hero.invitationWording, activeLanguage)}
                </p>
                <div className="mt-8 grid grid-cols-4 gap-3 border-t border-white/15 pt-6">
                  {[
                    { label: 'Days', val: countdown.days },
                    { label: 'Hrs', val: padTwo(countdown.hours) },
                    { label: 'Min', val: padTwo(countdown.minutes) },
                    { label: 'Sec', val: padTwo(countdown.seconds) },
                  ].map((u) => (
                    <div key={u.label}>
                      <div className="font-mono-tabular text-xl text-[#E5C07B]">{u.val}</div>
                      <div className="text-[10px] uppercase tracking-widest text-white/50">{u.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Film Reels / Events */}
        <section id="reels" className="border-t border-white/10 py-16">
          <div className="mx-auto max-w-5xl px-6">
            <h2 className="font-bodoni text-3xl italic text-[#E5C07B]">Evening Program</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {invitation.events.map((ev, idx) => {
                const dt = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
                return (
                  <article key={ev.id} className="border border-white/15 bg-[#12100E] p-7">
                    <p className="font-mono-tabular text-xs text-[#E5C07B]">
                      REEL 0{idx + 1} · {dt.timeLabel}
                    </p>
                    <h3 className="mt-3 font-bodoni text-2xl">{pickText(ev.title, activeLanguage)}</h3>
                    <p className="mt-1 text-xs text-white/60">{ev.venueName} · {dt.dateLabel}</p>
                    <p className="mt-4 text-sm text-white/75">{pickText(ev.description, activeLanguage)}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Gallery */}
        {invitation.gallery.length > 0 && (
          <section id="stills" className="border-t border-white/10 py-16">
            <div className="mx-auto max-w-5xl px-6">
              <h2 className="font-bodoni text-3xl italic text-[#E5C07B]">Still Frames</h2>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {invitation.gallery.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="border border-white/15 bg-black p-2 text-left"
                  >
                    <div className="aspect-[16/10] overflow-hidden">
                      <ImageWithFallback
                        src={item.url}
                        alt={pickText(item.caption, activeLanguage) || 'Noir frame'}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="mt-2 font-mono-tabular text-xs text-white/60">
                      {pickText(item.caption, activeLanguage)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Venue & RSVP */}
        <section id="rsvp" className="border-t border-white/10 py-16">
          <div className="mx-auto grid max-w-5xl gap-10 px-6 lg:grid-cols-2">
            <div className="border border-white/15 p-8">
              <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#E5C07B]">Location</p>
              <h2 className="mt-2 font-bodoni text-2xl">{pickText(invitation.venue.name, activeLanguage)}</h2>
              <p className="mt-2 text-sm text-white/70">{pickText(invitation.venue.address, activeLanguage)}</p>
              <p className="mt-4 text-sm text-white/70">{pickText(invitation.venue.directions, activeLanguage)}</p>
              {safeMapUrl && (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-1.5 text-xs text-[#E5C07B] underline"
                >
                  <span>Directions</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {invitation.rsvpSettings.enabled && (
              <div className="border border-[#E5C07B]/40 bg-[#12100E] p-8">
                <h2 className="font-bodoni text-2xl text-[#E5C07B]">R.S.V.P.</h2>
                {rsvp.submitted ? (
                  <div className="mt-5 border border-[#E5C07B]/40 p-5">
                    <div className="flex items-center gap-2 text-[#E5C07B]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Seat reserved for {rsvp.submitted.guestName}</span>
                    </div>
                    <button type="button" onClick={rsvp.resetForm} className="mt-3 text-xs underline text-white/70">
                      Modify response
                    </button>
                  </div>
                ) : (
                  <form onSubmit={rsvp.handleSubmit} noValidate className="mt-5 space-y-4">
                    <input
                      aria-label="Full Name"
                      placeholder="Full Name *"
                      value={rsvp.guestName}
                      onChange={(e) => rsvp.setGuestName(e.target.value)}
                      className="w-full border border-white/20 bg-black px-3.5 py-2.5 text-sm text-white"
                    />
                    {rsvp.errors.guestName && <p className="text-xs text-[#E5C07B]">{rsvp.errors.guestName}</p>}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        aria-label="Email"
                        placeholder="Email"
                        value={rsvp.email}
                        onChange={(e) => rsvp.setEmail(e.target.value)}
                        className="border border-white/20 bg-black px-3.5 py-2.5 text-sm text-white"
                      />
                      <input
                        aria-label="Phone"
                        placeholder="Phone"
                        value={rsvp.phone}
                        onChange={(e) => rsvp.setPhone(e.target.value)}
                        className="border border-white/20 bg-black px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    {rsvp.errors.phone && <p className="text-xs text-[#E5C07B]">{rsvp.errors.phone}</p>}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <select
                        aria-label="Attendance"
                        value={rsvp.attendance}
                        onChange={(e) => rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')}
                        className="border border-white/20 bg-black px-3.5 py-2.5 text-sm text-white"
                      >
                        <option value="attending">Attending</option>
                        <option value="declining">Declining</option>
                      </select>
                      <input
                        aria-label="Guest count"
                        type="number"
                        min={1}
                        max={invitation.rsvpSettings.maxPartySize}
                        value={rsvp.guestCount}
                        onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                        className="border border-white/20 bg-black px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={rsvp.submitting}
                      className="w-full bg-[#E5C07B] py-3 text-xs font-semibold tracking-widest uppercase text-[#0B0A09]"
                    >
                      {rsvp.submitting ? 'Confirming...' : 'Reserve Seat'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        <footer className="border-t border-white/10 py-10 text-center text-xs text-white/50">
          <p className="font-bodoni text-xl italic text-[#E5C07B]">{pickText(invitation.closing.title, activeLanguage)}</p>
          <p className="mt-2">{pickText(invitation.closing.signOff, activeLanguage)}</p>
        </footer>
      </main>

      <AccessibleLightbox
        items={invitation.gallery}
        activeIndex={lightboxIndex}
        activeLanguage={activeLanguage}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </div>
  );
}
