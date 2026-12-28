// crypto.randomUUID only exists on https and localhost, so there is a fallback
// for opening the app from another device on the same network.
export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
