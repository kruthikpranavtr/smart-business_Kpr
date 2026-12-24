// Ids made in the same millisecond must still differ (the old ones used only the last 3 digits of the clock)
let counter = 0;

export function newId(prefix) {
  counter = (counter + 1) % 1296;
  return `${prefix}-${Date.now().toString(36).slice(-6)}${counter.toString(36).padStart(2, '0')}`.toUpperCase();
}

/** The next free number of a series such as INV-2026-021, counted inside one business */
export function nextNumber(prefix, values) {
  const used = values
    .filter(v => String(v).startsWith(`${prefix}-`))
    .map(v => Number(String(v).slice(prefix.length + 1)))
    .filter(Number.isInteger);
  return `${prefix}-${String(Math.max(0, ...used) + 1).padStart(3, '0')}`;
}
