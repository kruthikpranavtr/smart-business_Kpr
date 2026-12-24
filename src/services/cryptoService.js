// Cryptographic and Credential Management Utility for SMARTORA
// Provides secure SHA-256 salted hashing, password verification, and credential generation

/**
 * Generates a SHA-256 hash using the Web Crypto API, with synchronous fallback
 * @param {string} password - The plaintext password
 * @param {string} salt - The unique salt for the password
 * @returns {Promise<string>|string} - Hex-encoded hash string
 */
export async function hashPasswordAsync(password, salt = 'smartora_default_salt') {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`${salt}:${password}:${salt}`);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return hashPasswordSync(password, salt);
}

const random = limit => crypto.getRandomValues(new Uint32Array(1))[0] % limit;

const K = [];
const START = [];
// The constants of SHA-256: fractions of the square and cube roots of the first primes
for (let n = 2; K.length < 64; n += 1) {
  let prime = true;
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) prime = false;
  if (!prime) continue;
  if (START.length < 8) START.push(((n ** 0.5 % 1) * 4294967296) | 0);
  K.push(((n ** (1 / 3) % 1) * 4294967296) | 0);
}
const rotate = (x, n) => (x >>> n) | (x << (32 - n));

/** SHA-256 without waiting; the browser's own version only works on https pages and with await */
export function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const blocks = ((bytes.length + 8) >> 6) + 1;
  const words = new Int32Array(blocks * 16);
  bytes.forEach((b, i) => { words[i >> 2] |= b << (24 - (i % 4) * 8); });
  words[bytes.length >> 2] |= 0x80 << (24 - (bytes.length % 4) * 8);
  words[words.length - 1] = bytes.length * 8;
  const hash = [...START];
  const w = new Int32Array(64);
  for (let block = 0; block < blocks; block += 1) {
    for (let i = 0; i < 64; i += 1) {
      if (i < 16) { w[i] = words[block * 16 + i]; continue; }
      const a = w[i - 15], b = w[i - 2];
      w[i] = w[i - 16] + (rotate(a, 7) ^ rotate(a, 18) ^ (a >>> 3)) + w[i - 7] + (rotate(b, 17) ^ rotate(b, 19) ^ (b >>> 10));
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => { hash[i] = (hash[i] + x) | 0; });
  }
  return hash.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

/**
 * Hash of a password that is kept in this browser: SHA-256, 1000 times over, with a salt.
 * (The old version was a 32-bit checksum under the name "sha256".)
 */
export function hashPasswordSync(password, salt = 'smartora_default_salt') {
  let hash = `${salt}:${password}`;
  for (let i = 0; i < 1000; i += 1) hash = sha256(`${hash}:${salt}`);
  return `s2_${hash}`;
}

/**
 * Verifies a password against a stored hash
 * @param {string} inputPassword
 * @param {string} storedHash
 * @param {string} salt
 * @returns {boolean}
 */
export function verifyPassword(inputPassword, storedHash, salt = 'smartora_default_salt') {
  if (!inputPassword || !storedHash) return false;
  // The sample users without a password of their own use the demo password. The word "admin" used to open every account.
  if (storedHash === 'admin') return inputPassword === 'admin';
  return hashPasswordSync(inputPassword, salt) === storedHash;
}

/**
 * Generates a random cryptographic salt
 * @returns {string}
 */
export function generateSalt() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let salt = '';
  for (let i = 0; i < 16; i++) {
    salt += chars.charAt(random(chars.length));
  }
  return salt;
}

/**
 * Generates a high-entropy temporary password
 * Example format: Sm@rt8492!
 * @returns {string}
 */
export function generateTempPassword() {
  const words = ['Smart', 'Secure', 'Omni', 'Apex', 'Cloud', 'Pulse', 'Hyper', 'Nova'];
  const symbols = ['!', '@', '#', '$', '%', '&', '*'];
  const randomWord = words[random(words.length)];
  const randomSymbol = symbols[random(symbols.length)];
  const randomNum = 100000 + random(900000);
  return `${randomWord}${randomSymbol}${randomNum}`;
}

/**
 * Generates a standard formatted unique Staff ID
 * Example: STF-TECH-004
 * @param {string} companyCode
 * @param {number} sequenceNumber
 * @returns {string}
 */
export function generateStaffId(companyCode = 'CMP', sequenceNumber = 1) {
  const code = (companyCode || 'CMP').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  const padSeq = String(sequenceNumber).padStart(3, '0');
  return `STF-${code}-${padSeq}`;
}

/**
 * Generates a standard formatted unique Company Admin ID
 * Example: ADM-TECH-001
 * @param {string} companyCode
 * @param {number} sequenceNumber
 * @returns {string}
 */
export function generateAdminId(companyCode = 'CMP', sequenceNumber = 1) {
  const code = (companyCode || 'CMP').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  const padSeq = String(sequenceNumber).padStart(3, '0');
  return `ADM-${code}-${padSeq}`;
}

const DEPT_MAP = {
  'sales': 'SALES',
  'enterprise sales': 'SALES',
  'enterprise sales & accounts': 'SALES',
  'human resources': 'HR',
  'hr': 'HR',
  'finance': 'FINANCE',
  'finance & accounts': 'FINANCE',
  'accounts': 'FINANCE',
  'engineering': 'ENG',
  'engineering & technology': 'ENG',
  'it': 'IT',
  'information technology': 'IT',
  'operations': 'OPS',
  'operations & logistics': 'OPS',
  'marketing': 'MARKETING',
  'customer support': 'SUPPORT',
  'support': 'SUPPORT',
  'computer science': 'CS',
  'computer science & engineering': 'CS',
  'electronics': 'EC',
  'mechanical': 'MECH',
  'civil': 'CIVIL',
  'front desk': 'FRONTDESK',
  'housekeeping': 'HOUSEKEEPING',
  'food & beverage': 'FB',
  'kitchen': 'KITCHEN',
  'maintenance': 'MAINT',
  'spa': 'SPA',
  'activities': 'ACTIVITIES'
};

export function normalizeNamePrefix(fullName = '') {
  const clean = String(fullName).trim().replace(/^(dr\.|mr\.|mrs\.|ms\.|prof\.)\s+/i, '');
  const firstWord = clean.split(/[\s_-]+/)[0] || 'USER';
  const alphanumeric = firstWord.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return alphanumeric.slice(0, 8) || 'USER';
}

export function normalizeDeptCode(deptName = '') {
  if (!deptName) return 'GEN';
  const clean = String(deptName).trim().toLowerCase();
  if (DEPT_MAP[clean]) return DEPT_MAP[clean];
  for (const [key, code] of Object.entries(DEPT_MAP)) {
    if (clean.includes(key)) return code;
  }
  const fallback = clean.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return fallback.slice(0, 6) || 'DEPT';
}

export function generateIntelligentEmployeeId(fullName, deptName, existingEmployees = []) {
  const namePrefix = normalizeNamePrefix(fullName);
  const deptCode = normalizeDeptCode(deptName);
  const basePrefix = `${namePrefix}-${deptCode}-`;

  let maxSeq = 0;
  for (const emp of existingEmployees) {
    const id = String(emp.employeeId || emp.userId || emp.staffId || emp.id || '').toUpperCase();
    if (id.startsWith(basePrefix)) {
      const remainder = id.slice(basePrefix.length);
      const parsed = parseInt(remainder, 10);
      if (!isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `${basePrefix}${nextSeq}`;
}

export function generateIntelligentStudentId(fullName, deptName, batchYear = 2026, existingStudents = []) {
  const namePrefix = normalizeNamePrefix(fullName);
  const deptCode = normalizeDeptCode(deptName);
  const basePrefix = `${namePrefix}-${deptCode}-${batchYear}-`;

  let maxSeq = 0;
  for (const s of existingStudents) {
    const id = String(s.studentId || s.userId || s.id || '').toUpperCase();
    if (id.startsWith(basePrefix)) {
      const remainder = id.slice(basePrefix.length);
      const parsed = parseInt(remainder, 10);
      if (!isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `${basePrefix}${nextSeq}`;
}

