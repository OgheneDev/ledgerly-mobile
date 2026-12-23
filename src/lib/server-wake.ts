import { useSyncExternalStore } from 'react';

/**
 * The API is hosted on Render, which puts it to sleep after about 15 minutes without traffic.
 * The next request then waits (30 seconds or more) while it starts. This notices that wait so
 * the app can explain it.
 */
const SLOW_AFTER_MS = 4_000;
/** If the server replied more recently than this it is awake, so a slow reply is just a slow network. */
const AWAKE_FOR_MS = 14 * 60_000;

let inFlight = 0;
let lastReplyAt = 0;
let waking = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function setWaking(value: boolean) {
  if (waking === value) return;
  waking = value;
  listeners.forEach((listener) => listener());
}

function settle() {
  if (timer) clearTimeout(timer);
  timer = null;
  setWaking(false);
}

/** Call when a request starts, then call the result once with whether the API itself replied. */
export function trackRequest(): (replied: boolean) => void {
  inFlight += 1;
  if (!timer && !waking && Date.now() - lastReplyAt > AWAKE_FOR_MS) {
    timer = setTimeout(() => {
      timer = null;
      setWaking(true);
    }, SLOW_AFTER_MS);
  }
  return (replied) => {
    inFlight -= 1;
    if (replied) lastReplyAt = Date.now();
    if (replied || inFlight === 0) settle();
  };
}

/** Gateway errors come from Render's proxy, not from our server. */
export const isServerReply = (status: number) => status < 502 || status > 504;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const isWaking = () => waking;

/** True while a request has been waiting long enough that the server is probably starting up. */
export const useServerWaking = () => useSyncExternalStore(subscribe, isWaking, isWaking);
