// Browsers slow down timers in background tabs, but not inside a worker. This
// only says "check the time now". The time itself comes from timestamps.
setInterval(() => postMessage('tick'), 250);
