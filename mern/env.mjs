export function envInt(name, fallback, { min = 1, max = Infinity } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error(`Invalid integer for ${name}: "${raw}".`);
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`Invalid integer for ${name}: "${raw}".`);
  }
  return Math.max(min, Math.min(max, parsed));
}
