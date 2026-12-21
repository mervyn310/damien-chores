// ─────────────────────────────────────────────────────────────
// FACE ID / TOUCH ID for Dad's screens (instead of typing the PIN).
//
// How it works: Dad turns it on once per device (after typing the PIN).
// That creates a "passkey" for this app, kept by Apple in Dad's iCloud
// Keychain and protected by his Face ID / Touch ID. To open the Dad
// screens, the app asks the iPhone to confirm that passkey.
//
// It is switched on per device (saved in this device's storage), so it
// only appears where Dad set it up. On Damien's phone, keep the PIN:
// Face ID there would recognise Damien.
//
// Note: there is no server, so this is a family-level lock like the PIN,
// not bank-level security.
// ─────────────────────────────────────────────────────────────

const KEY = 'damien-chores-faceid';
const USER_ID = new TextEncoder().encode('dad'); // same "user" on every device

/** Can this device do Face ID / Touch ID for web apps? */
export async function faceIdAvailable() {
  try {
    return Boolean(window.PublicKeyCredential)
      && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Has Dad turned it on for this device? */
export function faceIdOn() {
  return localStorage.getItem(KEY) === 'on';
}

function challenge() {
  return crypto.getRandomValues(new Uint8Array(32));
}

/** Turn on for this device: the phone asks for Face ID / Touch ID once. */
export async function turnOnFaceId() {
  await navigator.credentials.create({
    publicKey: {
      rp: { name: "Damien's chores" },
      user: { id: USER_ID, name: 'Dad', displayName: 'Dad' },
      challenge: challenge(),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: {
        authenticatorAttachment: 'platform', // this phone's own Face ID / Touch ID
        residentKey: 'required',
        userVerification: 'required',
      },
      timeout: 60000,
    },
  });
  localStorage.setItem(KEY, 'on');
}

export function turnOffFaceId() {
  localStorage.removeItem(KEY);
}

/** Ask for Face ID / Touch ID. Resolves true if it is Dad's passkey. */
export async function unlockWithFaceId() {
  const cred = await navigator.credentials.get({
    publicKey: { challenge: challenge(), userVerification: 'required', timeout: 60000 },
  });
  const handle = cred?.response?.userHandle;
  return Boolean(handle) && new TextDecoder().decode(handle) === 'dad';
}
