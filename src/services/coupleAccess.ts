import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { BOOTSTRAPPED_ADMIN_EMAIL } from './repository';
import {
  normalizeEmail,
  sanitizeCoupleEmails,
  type CoupleAccessConfig,
} from '../utils/coupleAccess';

const CONFIG_DOC_ID = 'config';

export type EditorRole = 'admin' | 'couple' | 'none';

export interface EditorAccessResult {
  canEdit: boolean;
  role: EditorRole;
  email: string | null;
  verified: boolean;
}

export async function fetchCoupleAccessConfig(
  invitationId: string,
): Promise<CoupleAccessConfig> {
  const ref = doc(db, 'invitations', invitationId, 'coupleAccess', CONFIG_DOC_ID);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return { enabled: true, emails: [] };
  }
  const data = snap.data() as Record<string, unknown>;
  const rawEmails = Array.isArray(data.emails) ? data.emails.map(String) : [];
  return {
    enabled: typeof data.enabled === 'boolean' ? data.enabled : true,
    emails: sanitizeCoupleEmails(rawEmails),
    updatedAt:
      data.updatedAt && typeof (data.updatedAt as { toDate?: () => Date }).toDate === 'function'
        ? (data.updatedAt as { toDate: () => Date }).toDate().toISOString()
        : undefined,
  };
}

export async function saveCoupleAccessConfig(
  invitationId: string,
  config: { enabled: boolean; emails: string[] },
): Promise<CoupleAccessConfig> {
  const user = auth.currentUser;
  if (!user) throw new Error('Admin sign-in is required to update couple edit access.');

  const cleanEmails = sanitizeCoupleEmails(config.emails);
  const payload = {
    enabled: Boolean(config.enabled),
    emails: cleanEmails,
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'invitations', invitationId, 'coupleAccess', CONFIG_DOC_ID), payload);

  return {
    enabled: payload.enabled,
    emails: cleanEmails,
    updatedAt: new Date().toISOString(),
  };
}

export async function checkCurrentUserCanEditInvitation(
  invitationId: string,
): Promise<EditorAccessResult> {
  const user = auth.currentUser;
  if (!user) {
    return { canEdit: false, role: 'none', email: null, verified: false };
  }

  const email = normalizeEmail(user.email);
  const verified = Boolean(user.emailVerified);
  if (!verified || !email) {
    return { canEdit: false, role: 'none', email: email || null, verified };
  }

  if (email === normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL)) {
    return { canEdit: true, role: 'admin', email, verified: true };
  }

  try {
    const config = await fetchCoupleAccessConfig(invitationId);
    if (config.enabled && config.emails.includes(email)) {
      return { canEdit: true, role: 'couple', email, verified: true };
    }
  } catch {
    // Firestore denies read when caller's email is not listed in coupleAccess/config
  }

  return { canEdit: false, role: 'none', email, verified: true };
}
