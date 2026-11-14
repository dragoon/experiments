export const PRESETS = Object.freeze({
  emerald: { name: 'Emerald Silence', note: 'Quiet curtains. An endless night.', intensity: 65, speed: 0.6, reflection: false, palette: 0, layers: 3 },
  violet: { name: 'Violet Lagoon', note: 'The sky above. The sky below.', intensity: 72, speed: 0.7, reflection: true, palette: 1, layers: 3 },
  storm: { name: 'Polar Storm', note: 'A restless sky, a world asleep.', intensity: 92, speed: 1.2, reflection: true, palette: 2, layers: 4 },
});
export const STORAGE_KEY = 'aurora-postcards:v1';
export const MAX_FAVOURITES = 24;
export const DEFAULT_SETTINGS = Object.freeze({ seed: 'northern-001', preset: 'emerald', intensity: 65, speed: 0.6, reflection: false });
export function hashSeed(value) {
  let hash = 2166136261;
  for (const char of value) { hash ^= char.codePointAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}
export function randomSeed() {
  const value = crypto.getRandomValues(new Uint32Array(1))[0];
  return `night-${value.toString(36)}`;
}
// Validate saved data before it reaches either the DOM or WebGL uniforms.
export function normaliseSettings(value) {
  if (!value || typeof value !== 'object' || typeof value.seed !== 'string' || !value.seed.trim() || value.seed.trim().length > 64 || !Object.hasOwn(PRESETS, value.preset)) return null;
  if (!Number.isFinite(value.intensity) || value.intensity < 0 || value.intensity > 100 || !Number.isFinite(value.speed) || value.speed < 0 || value.speed > 2 || typeof value.reflection !== 'boolean') return null;
  return { seed: value.seed.trim(), preset: value.preset, intensity: Math.round(value.intensity), speed: Math.round(value.speed * 10) / 10, reflection: value.reflection };
}
export function settingsKey(value) { return JSON.stringify(normaliseSettings(value)); }
export function applyPreset(settings, preset) {
  const { intensity, speed, reflection } = PRESETS[preset];
  return { ...settings, preset, intensity, speed, reflection };
}
