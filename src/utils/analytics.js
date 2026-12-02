// Minimal tracking stub (spec section 10). Events are logged to the console and kept in memory.
const events = [];

export function track(name, props = {}) {
  const event = { name, props, ts: Date.now() };
  events.push(event);
  console.debug("[analytics]", name, props);
  return event;
}

export function getTrackedEvents() {
  return [...events];
}
