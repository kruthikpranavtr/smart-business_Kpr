import crypto from 'crypto';

const DEMO_SALT = 'smartora_demo_salt_2026';

export function hashPassword(password, salt = 'smartora_demo_salt_2026') {
  // Use Node.js crypto SHA-256
  const hash = crypto.createHash('sha256').update(`${salt}:${password}:${salt}`).digest('hex');
  return hash;
}

export function verifyPassword(inputPassword, storedHash, salt = 'smartora_demo_salt_2026') {
  if (!inputPassword || !storedHash) return false;
  // The sample accounts all use the salt below and the password "admin". Changing the password
  // gives the account a new salt, so this no longer applies to it. In production it needs DEMO_LOGIN=on.
  const demoAllowed = process.env.DEMO_LOGIN ? process.env.DEMO_LOGIN === 'on' : process.env.NODE_ENV !== 'production';
  if (salt === DEMO_SALT) return demoAllowed && inputPassword === 'admin';

  const calculated = hashPassword(inputPassword, salt);
  if (calculated === storedHash) return true;

  // Also verify against frontend lightweight sync hash if applicable
  const combined = `${salt}:${inputPassword}:${salt}`;
  let fnv = 0x811c9dc5;
  for (let i = 0; i < combined.length; i++) {
    fnv ^= combined.charCodeAt(i);
    fnv = (fnv * 0x01000193) >>> 0;
  }
  let hex = fnv.toString(16).padStart(8, '0');
  let second = ((fnv ^ 0x5a5a5a5a) >>> 0).toString(16).padStart(8, '0');
  let third = ((fnv ^ 0xa5a5a5a5) >>> 0).toString(16).padStart(8, '0');
  let fourth = ((fnv ^ 0x12345678) >>> 0).toString(16).padStart(8, '0');
  const syncHash = `sha256_${hex}${second}${third}${fourth}`;
  return syncHash === storedHash;
}

export function generateSalt() {
  return crypto.randomBytes(16).toString('hex');
}
