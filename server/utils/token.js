import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * Signed session tokens. The token used to be only the user id, so anyone who knew an id
 * (they are shown in the app) could act as that user without a password.
 */
const DATA_DIR = process.env.SMARTORA_DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const SECRET_FILE = path.join(DATA_DIR, '.session_secret');
const LIFETIME = 7 * 24 * 60 * 60 * 1000;

let secret;
function getSecret() {
  if (secret) return secret;
  secret = process.env.SESSION_SECRET;
  if (!secret) {
    try {
      secret = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    } catch {
      // Kept in a file that is not in git, so logins survive a restart
      secret = crypto.randomBytes(32).toString('hex');
      fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 });
    }
  }
  return secret;
}

const sign = (text) => crypto.createHmac('sha256', getSecret()).update(text).digest('base64url');

/** The password hash is part of the signature: changing the password ends all other sessions. */
export function createToken(user, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ u: user.userId, e: now + LIFETIME })).toString('base64url');
  return `${body}.${sign(`${body}.${user.passwordHash}`)}`;
}

export function readTokenUserId(token, now = Date.now()) {
  try {
    const { u, e } = JSON.parse(Buffer.from(String(token).split('.')[0], 'base64url').toString());
    return typeof u === 'string' && e > now ? u : null;
  } catch {
    return null;
  }
}

export function isTokenOf(token, user) {
  const [body, signature = ''] = String(token).split('.');
  const expected = Buffer.from(sign(`${body}.${user.passwordHash}`));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
