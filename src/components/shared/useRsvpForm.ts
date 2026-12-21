import { useEffect, useState } from 'react';
import type {
  AttendanceStatus,
  Invitation,
  RsvpDraftInput,
  RsvpSubmission,
} from '../../types/invitation';
import { validateRsvpDraft } from '../../utils/validation';

export function useRsvpForm(
  invitation: Invitation,
  onSubmitRsvp: (draft: RsvpDraftInput) => Promise<RsvpSubmission>,
  guestNameParam?: string,
  guestTokenParam?: string,
) {
  const [guestName, setGuestName] = useState(guestNameParam ?? '');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [attendance, setAttendance] = useState<AttendanceStatus>('attending');
  const [guestCount, setGuestCount] = useState<number>(1);
  const [attendingEvents, setAttendingEvents] = useState<string[]>(() =>
    invitation.events.map((e) => e.id),
  );
  const [mealPreference, setMealPreference] = useState<string>(
    invitation.rsvpSettings.mealOptions[0] ?? '',
  );
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof RsvpDraftInput, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<RsvpSubmission | null>(null);

  useEffect(() => {
    if (guestNameParam && !guestName) {
      setGuestName(guestNameParam);
    }
  }, [guestNameParam, guestName]);

  const toggleEvent = (eventId: string) => {
    setAttendingEvents((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const draft: RsvpDraftInput = {
      guestName,
      email,
      phone,
      attendance,
      guestCount: attendance === 'attending' ? guestCount : 1,
      attendingEvents: attendance === 'attending' ? attendingEvents : [],
      mealPreference: attendance === 'attending' ? mealPreference : '',
      message,
      guestToken: guestTokenParam,
    };

    const validation = validateRsvpDraft(draft, invitation.rsvpSettings.maxPartySize);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const saved = await onSubmitRsvp(draft);
      setSubmitted(saved);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit RSVP.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmitted(null);
    setSubmitError(null);
    setErrors({});
  };

  return {
    guestName,
    setGuestName,
    email,
    setEmail,
    phone,
    setPhone,
    attendance,
    setAttendance,
    guestCount,
    setGuestCount,
    attendingEvents,
    toggleEvent,
    mealPreference,
    setMealPreference,
    message,
    setMessage,
    errors,
    submitting,
    submitError,
    submitted,
    handleSubmit,
    resetForm,
  };
}
