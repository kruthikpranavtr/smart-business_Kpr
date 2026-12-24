// A picture with the initials, for everybody without a photo
export function avatarOf(person) {
  if (person?.avatar) return person.avatar;
  const letters = String(person?.name || '?').replace(/^(Dr|Prof|Mr|Mrs|Ms)\.?\s+/i, '').split(/\s+/).map(w => w[0]).filter(c => /[\p{L}\p{N}]/u.test(c || '')).slice(0, 2).join('').toUpperCase() || '?';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150"><rect width="150" height="150" fill="#1b5fae"/><text x="75" y="80" fill="#fff" font-family="system-ui,sans-serif" font-size="58" font-weight="600" text-anchor="middle" dominant-baseline="middle">${letters}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
