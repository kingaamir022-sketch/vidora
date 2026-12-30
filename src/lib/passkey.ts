// v1.0.48 item 5 — passkey-first sign-in, honest local version.
//
// What this is: WebAuthn platform-authenticator device unlock
// (Windows Hello PIN/fingerprint/face on PC, device biometric/PIN in
// a supporting browser). The signed-in user registers this device
// once; afterwards "Passkey se kholo" asks the platform authenticator
// and, when it answers for the registered credential with our fresh
// challenge, the local session is restored without typing a password.
//
// What this is NOT: a synced cross-device passkey. That needs a
// server to store/verify credentials across devices — Vexora has no
// server yet, so this unlock works only on the device where it was
// registered. Email + password always remains as recovery. Nothing
// here fakes a server check: the platform authenticator itself gates
// on the user's PIN/biometric before it will answer.

export const PASSKEY_KEY = 'vexora.passkey.v1';

export interface PasskeyRecord {
  email: string;
  credentialId: string; // base64url, public identifier — not a secret
  createdAt: number;
  label: string;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(text: string): Uint8Array {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function readPasskey(storage: StorageLike | null = defaultStorage()): PasskeyRecord | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PASSKEY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PasskeyRecord;
    return parsed && parsed.email && parsed.credentialId ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPasskey(storage: StorageLike | null = defaultStorage()): void {
  storage?.removeItem(PASSKEY_KEY);
}

/** Is a platform authenticator (Windows Hello / biometric) available? */
export async function passkeySupported(
  pkc: typeof PublicKeyCredential | undefined =
    typeof window !== 'undefined' ? window.PublicKeyCredential : undefined,
): Promise<boolean> {
  if (!pkc || typeof navigator === 'undefined' || !navigator.credentials) return false;
  try {
    return await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function randomChallenge(): Uint8Array {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytes;
}

export interface CredentialsApi {
  create: (options: CredentialCreationOptions) => Promise<Credential | null>;
  get: (options: CredentialRequestOptions) => Promise<Credential | null>;
}

function defaultApi(): CredentialsApi | null {
  if (typeof navigator === 'undefined' || !navigator.credentials) return null;
  return navigator.credentials as unknown as CredentialsApi;
}

/** Register this device for the signed-in email. */
export async function registerPasskey(
  email: string,
  api: CredentialsApi | null = defaultApi(),
  storage: StorageLike | null = defaultStorage(),
): Promise<PasskeyRecord> {
  if (!api) throw new Error('Is device par passkey (Windows Hello / fingerprint) available nahi hai.');
  const userId = new TextEncoder().encode(email.trim().toLowerCase());
  const credential = (await api.create({
    publicKey: {
      challenge: randomChallenge() as BufferSource,
      rp: { name: 'Vexora' },
      user: { id: userId as BufferSource, name: email, displayName: email },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error('Passkey nahi bana — dobara koshish karein.');
  const record: PasskeyRecord = {
    email: email.trim().toLowerCase(),
    credentialId: base64UrlEncode(new Uint8Array(credential.rawId)),
    createdAt: Date.now(),
    label: 'Is device ka passkey',
  };
  storage?.setItem(PASSKEY_KEY, JSON.stringify(record));
  return record;
}

/**
 * Unlock with the registered device passkey. Returns the email to
 * restore the session for. Throws with a plain reason otherwise —
 * the caller keeps email/password as the recovery path.
 */
export async function unlockWithPasskey(
  api: CredentialsApi | null = defaultApi(),
  storage: StorageLike | null = defaultStorage(),
): Promise<string> {
  const record = readPasskey(storage);
  if (!record) throw new Error('Is device par passkey set nahi hai. Pehle email se login karke set karein.');
  if (!api) throw new Error('Is device par passkey available nahi hai. Email aur password se login karein.');
  const challenge = randomChallenge();
  const assertion = (await api.get({
    publicKey: {
      challenge: challenge as BufferSource,
      allowCredentials: [{ type: 'public-key', id: base64UrlDecode(record.credentialId) as BufferSource }],
      userVerification: 'required',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  if (!assertion) throw new Error('Passkey se nahi khula. Email aur password se login karein.');
  if (base64UrlEncode(new Uint8Array(assertion.rawId)) !== record.credentialId) {
    throw new Error('Yeh passkey is account ka nahi hai.');
  }
  // The authenticator signed our fresh challenge into clientDataJSON;
  // verify it echoes the challenge we sent (replay guard).
  const response = assertion.response as AuthenticatorAssertionResponse;
  try {
    const clientData = JSON.parse(new TextDecoder().decode(response.clientDataJSON)) as { challenge?: string };
    if (clientData.challenge !== base64UrlEncode(challenge)) {
      throw new Error('Passkey jawab purana lagta hai — dobara koshish karein.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('purana')) throw err;
    throw new Error('Passkey jawab parha nahi gaya. Email aur password se login karein.');
  }
  return record.email;
}
