import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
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

function RoyalCrestSvg() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="29" stroke="#C9A45C" strokeWidth="1" />
      <circle cx="32" cy="32" r="24" stroke="#C9A45C" strokeWidth="0.7" strokeDasharray="2 3" />
      <path d="M32 10 L38 24 L52 32 L38 40 L32 54 L26 40 L12 32 L26 24 Z" stroke="#C9A45C" strokeWidth="1" />
      <circle cx="32" cy="32" r="4" fill="#C9A45C" />
    </svg>
  );
}

export function RoyalHeritageTheme({
  invitation,
  activeLanguage,
  guestNameParam,
  guestTokenParam,
  onSubmitRsvp,
}: ThemeProps) {
  const reduceMotion = useReducedMotion();
  const skipParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';
  const [entered, setEntered] = useState(!invitation.hero.introEnabled || Boolean(reduceMotion) || skipParam);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const countdown = useCountdown(invitation.eventDateIso);
  const rsvp = useRsvpForm(invitation, onSubmitRsvp, guestNameParam, guestTokenParam);
  const safeMapUrl = sanitizeExternalUrl(invitation.venue.mapUrl);

  if (!entered) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#132238] px-6 py-12 text-[#FAF6EE]">
        <div className="w-full max-w-lg border border-[#C9A45C]/50 bg-[#0F1B2D] p-10 text-center">
          <div className="mx-auto flex justify-center">
            <RoyalCrestSvg />
          </div>
          <p className="mt-6 font-cinzel text-xs tracking-[0.28em] uppercase text-[#C9A45C]">
            {pickText(invitation.hero.introTitle, activeLanguage) || 'Royal Celebration'}
          </p>
          <h1 className="mt-5 font-cinzel text-3xl sm:text-4xl tracking-wide text-[#FAF6EE]">
            {pickText(invitation.couple.partner1, activeLanguage)} &amp;{' '}
            {pickText(invitation.couple.partner2, activeLanguage)}
          </h1>
          <p className="mt-3 font-cormorant text-lg italic text-[#E7DEC8]">
            {pickText(invitation.hero.dateDisplay, activeLanguage)}
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setEntered(true)}
              className="border border-[#C9A45C] bg-[#C9A45C] px-7 py-3 font-cinzel text-xs font-semibold tracking-[0.2em] uppercase text-[#132238] hover:bg-[#D8B673]"
            >
              Enter Invitation
            </button>
            <button
              type="button"
              onClick={() => setEntered(true)}
              className="border border-[#C9A45C]/40 px-4 py-3 font-sans-ui text-xs text-[#E7DEC8] hover:bg-white/5"
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#132238]" data-theme="royal-heritage">
      <header className="border-b border-[#C9A45C]/30 bg-[#132238] text-[#FAF6EE]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-6 py-4">
          <span className="font-cinzel text-sm tracking-[0.22em] uppercase text-[#C9A45C] whitespace-nowrap">
            {invitation.couple.partner1.en.split(' ')[0]} · {invitation.couple.partner2.en.split(' ')[0]}
          </span>
          <nav className="hidden sm:flex items-center gap-6 font-sans-ui text-xs tracking-widest uppercase text-[#E7DEC8]">
            <a href="#chronicle" className="hover:text-[#C9A45C]">Chronicle</a>
            <a href="#procession" className="hover:text-[#C9A45C]">Events</a>
            <a href="#gallery" className="hover:text-[#C9A45C]">Gallery</a>
            <a href="#rsvp" className="hover:text-[#C9A45C]">RSVP</a>
          </nav>
          <AmbientMusicController music={invitation.music} variant="dark" />
        </div>
      </header>

      <main>
        {/* Symmetrical Palace Arch Hero */}
        <section className="mx-auto max-w-4xl px-6 pt-14 pb-16 text-center">
          <div className="mx-auto flex justify-center">
            <RoyalCrestSvg />
          </div>
          {guestNameParam && (
            <p className="mt-4 font-cormorant text-lg italic text-[#8A6D3B]">
              In the honored company of {guestNameParam}
            </p>
          )}
          <p className="mt-4 font-cinzel text-xs tracking-[0.28em] uppercase text-[#8A6D3B]">
            {pickText(invitation.couple.parentsNote, activeLanguage)}
          </p>
          <motion.h1
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 font-cinzel text-4xl sm:text-6xl font-medium tracking-wide text-[#132238] text-balance"
          >
            {pickText(invitation.couple.partner1, activeLanguage)} &amp;{' '}
            {pickText(invitation.couple.partner2, activeLanguage)}
          </motion.h1>
          <p className="mt-3 font-cormorant text-xl italic text-[#524636]">
            {pickText(invitation.hero.dateDisplay, activeLanguage)}
          </p>

          {/* Cusped Arch Portrait Frame */}
          <div className="mx-auto mt-10 max-w-md border border-[#C9A45C] bg-[#132238] p-3">
            <div className="overflow-hidden rounded-t-[180px] border border-[#C9A45C]/60 aspect-[3/4]">
              <ImageWithFallback
                src={invitation.hero.heroImageUrl}
                alt="Royal couple portrait"
                eager
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <p className="mx-auto mt-9 max-w-2xl font-cormorant text-xl leading-relaxed text-[#2C2A27]">
            {pickText(invitation.hero.invitationWording, activeLanguage)}
          </p>
        </section>

        {/* Sapphire Countdown Band */}
        <section className="bg-[#132238] py-12 text-[#FAF6EE]">
          <div className="mx-auto grid max-w-4xl grid-cols-4 gap-4 px-6 text-center">
            {[
              { label: 'Days', val: countdown.days },
              { label: 'Hours', val: padTwo(countdown.hours) },
              { label: 'Minutes', val: padTwo(countdown.minutes) },
              { label: 'Seconds', val: padTwo(countdown.seconds) },
            ].map((u) => (
              <div key={u.label} className="border border-[#C9A45C]/40 py-4">
                <div className="font-cinzel text-2xl sm:text-4xl text-[#C9A45C] tabular-nums">{u.val}</div>
                <div className="mt-1 font-sans-ui text-[11px] tracking-widest uppercase text-[#E7DEC8]/80">
                  {u.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Chronicle */}
        {invitation.story.enabled && (
          <section id="chronicle" className="mx-auto max-w-3xl px-6 py-16 text-center">
            <h2 className="font-cinzel text-2xl sm:text-3xl tracking-wide text-[#132238]">
              {pickText(invitation.story.title, activeLanguage)}
            </h2>
            <div className="mt-8 space-y-8">
              {invitation.story.chapters.map((ch) => (
                <div key={ch.id} className="border-t border-[#C9A45C]/35 pt-6">
                  <p className="font-cinzel text-xs tracking-widest uppercase text-[#8A6D3B]">{ch.year}</p>
                  <h3 className="mt-1 font-cormorant text-2xl font-semibold">{pickText(ch.title, activeLanguage)}</h3>
                  <p className="mt-2 font-cormorant text-lg text-[#453E36]">{pickText(ch.body, activeLanguage)}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Ceremonial Procession Timeline */}
        <section id="procession" className="border-y border-[#C9A45C]/30 bg-[#F3ECE0] py-16">
          <div className="mx-auto max-w-4xl px-6">
            <h2 className="text-center font-cinzel text-2xl sm:text-3xl tracking-wide text-[#132238]">
              Royal Itinerary
            </h2>
            <div className="mt-10 space-y-6">
              {invitation.events.map((ev) => {
                const dt = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
                return (
                  <article
                    key={ev.id}
                    className="grid gap-4 border border-[#C9A45C]/50 bg-[#FAF6EE] p-7 sm:grid-cols-[0.35fr_0.65fr]"
                  >
                    <div className="border-b sm:border-b-0 sm:border-r border-[#C9A45C]/30 pb-3 sm:pb-0 sm:pr-4">
                      <p className="font-cinzel text-xs tracking-widest uppercase text-[#8A6D3B]">{dt.dateLabel}</p>
                      <p className="mt-1 font-cormorant text-xl font-semibold">{dt.timeLabel}</p>
                      {ev.dressCode && (
                        <p className="mt-2 font-sans-ui text-xs text-[#5A5248]">{ev.dressCode}</p>
                      )}
                    </div>
                    <div>
                      <h3 className="font-cinzel text-xl text-[#132238]">{pickText(ev.title, activeLanguage)}</h3>
                      <p className="mt-1 font-sans-ui text-xs font-medium text-[#8A6D3B]">
                        {ev.venueName} · {ev.venueAddress}
                      </p>
                      <p className="mt-3 font-cormorant text-lg text-[#3D362E]">
                        {pickText(ev.description, activeLanguage)}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Gallery */}
        {invitation.gallery.length > 0 && (
          <section id="gallery" className="mx-auto max-w-5xl px-6 py-16">
            <h2 className="text-center font-cinzel text-2xl sm:text-3xl">Palace Gallery</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {invitation.gallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="overflow-hidden border border-[#C9A45C]/50 bg-white p-2 text-left"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <ImageWithFallback
                      src={item.url}
                      alt={pickText(item.caption, activeLanguage) || 'Royal gallery'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  {pickText(item.caption, activeLanguage) && (
                    <p className="mt-2 px-1 font-cormorant text-base italic text-[#3D362E]">
                      {pickText(item.caption, activeLanguage)}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Venue & RSVP */}
        <section id="rsvp" className="bg-[#132238] py-16 text-[#FAF6EE]">
          <div className="mx-auto grid max-w-5xl gap-10 px-6 lg:grid-cols-2">
            <div className="border border-[#C9A45C]/40 p-8">
              <p className="font-cinzel text-xs tracking-[0.2em] uppercase text-[#C9A45C]">The Venue</p>
              <h2 className="mt-2 font-cinzel text-2xl">{pickText(invitation.venue.name, activeLanguage)}</h2>
              <p className="mt-2 font-sans-ui text-sm text-[#E7DEC8]">{pickText(invitation.venue.address, activeLanguage)}</p>
              <p className="mt-4 font-cormorant text-lg text-[#E7DEC8]/90">
                {pickText(invitation.venue.directions, activeLanguage)}
              </p>
              {safeMapUrl && (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-2 border border-[#C9A45C] px-5 py-2.5 font-cinzel text-xs tracking-widest uppercase text-[#C9A45C] hover:bg-[#C9A45C] hover:text-[#132238]"
                >
                  <span>View Palace Map</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
            </div>

            {invitation.rsvpSettings.enabled && (
              <div className="border border-[#C9A45C]/40 bg-[#FAF6EE] p-8 text-[#132238]">
                <h2 className="font-cinzel text-2xl">Royal R.S.V.P.</h2>
                {rsvp.submitted ? (
                  <div className="mt-6 border border-[#132238]/25 bg-white p-5">
                    <div className="flex items-center gap-2 text-[#132238]">
                      <CheckCircle2 className="h-5 w-5 text-[#8A6D3B]" />
                      <span className="font-cinzel text-base">Confirmed for {rsvp.submitted.guestName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={rsvp.resetForm}
                      className="mt-4 text-xs underline text-[#8A6D3B]"
                    >
                      Submit another guest
                    </button>
                  </div>
                ) : (
                  <form onSubmit={rsvp.handleSubmit} noValidate className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="rh-name" className="block font-sans-ui text-xs font-medium">Full Name *</label>
                      <input
                        id="rh-name"
                        value={rsvp.guestName}
                        onChange={(e) => rsvp.setGuestName(e.target.value)}
                        className="mt-1 w-full border border-[#C9A45C]/60 bg-white px-3 py-2 text-sm"
                      />
                      {rsvp.errors.guestName && <p className="mt-1 text-xs text-red-700">{rsvp.errors.guestName}</p>}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="rh-email" className="block font-sans-ui text-xs font-medium">Email</label>
                        <input
                          id="rh-email"
                          type="email"
                          value={rsvp.email}
                          onChange={(e) => rsvp.setEmail(e.target.value)}
                          className="mt-1 w-full border border-[#C9A45C]/60 bg-white px-3 py-2 text-sm"
                        />
                        {rsvp.errors.email && <p className="mt-1 text-xs text-red-700">{rsvp.errors.email}</p>}
                      </div>
                      <div>
                        <label htmlFor="rh-phone" className="block font-sans-ui text-xs font-medium">Phone</label>
                        <input
                          id="rh-phone"
                          value={rsvp.phone}
                          onChange={(e) => rsvp.setPhone(e.target.value)}
                          className="mt-1 w-full border border-[#C9A45C]/60 bg-white px-3 py-2 text-sm"
                        />
                        {rsvp.errors.phone && <p className="mt-1 text-xs text-red-700">{rsvp.errors.phone}</p>}
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="rh-att" className="block font-sans-ui text-xs font-medium">Attendance</label>
                        <select
                          id="rh-att"
                          value={rsvp.attendance}
                          onChange={(e) => rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')}
                          className="mt-1 w-full border border-[#C9A45C]/60 bg-white px-3 py-2 text-sm"
                        >
                          <option value="attending">Accepts with Pleasure</option>
                          <option value="declining">Declines with Regret</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="rh-cnt" className="block font-sans-ui text-xs font-medium">Party Size</label>
                        <input
                          id="rh-cnt"
                          type="number"
                          min={1}
                          max={invitation.rsvpSettings.maxPartySize}
                          value={rsvp.guestCount}
                          onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                          className="mt-1 w-full border border-[#C9A45C]/60 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="rh-msg" className="block font-sans-ui text-xs font-medium">Note</label>
                      <textarea
                        id="rh-msg"
                        rows={2}
                        value={rsvp.message}
                        onChange={(e) => rsvp.setMessage(e.target.value)}
                        className="mt-1 w-full border border-[#C9A45C]/60 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    {rsvp.submitError && <p className="text-xs text-red-700">{rsvp.submitError}</p>}
                    <button
                      type="submit"
                      disabled={rsvp.submitting}
                      className="w-full bg-[#132238] py-3 font-cinzel text-xs tracking-[0.2em] uppercase text-[#C9A45C] hover:bg-[#1D314F]"
                    >
                      {rsvp.submitting ? 'Submitting...' : 'Confirm Attendance'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        <footer className="bg-[#FAF6EE] py-12 text-center px-6">
          <h2 className="font-cinzel text-2xl">{pickText(invitation.closing.title, activeLanguage)}</h2>
          <p className="mx-auto mt-2 max-w-xl font-cormorant text-lg text-[#524636]">
            {pickText(invitation.closing.message, activeLanguage)}
          </p>
          <p className="mt-4 font-cinzel text-xs tracking-widest uppercase text-[#8A6D3B]">
            {pickText(invitation.closing.signOff, activeLanguage)}
          </p>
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
