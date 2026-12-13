// "Walk through the door" (Courtyard 5.1). Pressing Start turns the button into an arch that
// grows over the whole screen while the debate request runs behind it. The overlay lives at the
// top of the app (DoorOverlay in App.jsx) so it stays on screen across the route change and the
// Debate Room chunk loading; the room lets it go once it is drawn underneath.
import { useSyncExternalStore } from 'react';
import { launchDebate, pendingDebate } from './debateSession.js';
import { DUR } from './motion.js';

/**
 * phase: idle | opening (growing, request running) | closing (shrinking back after an error)
 *        | leaving (fading out over the room; the overlay unmounts and calls done() when gone)
 */
let state = { phase: 'idle', rect: null, title: '', id: 0 };
let currentRun = null;
const listeners = new Set();

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

export const door = {
  get: () => state,
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** The room is drawn under the door: fade the door out. */
  release() {
    if (state.phase === 'opening') set({ phase: 'leaving' });
  },
  /** Shrink back to the button (an error before the debate started). */
  close() {
    if (state.phase === 'opening') set({ phase: 'closing' });
  },
  /** The door has shrunk back, or faded out over the room. */
  done() {
    if (state.phase !== 'idle') set({ phase: 'idle', rect: null });
  },
  /** Left for another page while the door was open (Back button, session expired). */
  abandon() {
    currentRun?.abort();
    currentRun = null;
    if (state.phase !== 'idle') set({ phase: 'closing' });
  },
};

export function useDoor() {
  return useSyncExternalStore(door.subscribe, door.get);
}

/** Is a door covering the screen right now? (Page wipes skip themselves when it is.) */
export const doorCovers = () => state.phase === 'opening';

const preloadRoom = () => import('../pages/DebateRoom.jsx');
/** The overlay is its own chunk (it carries the seating view); pages that can open the door preload it. */
export const preloadDoor = () => import('../components/room/DoorOverlay.jsx');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Starts the debate and walks through the door. Resolves once the room is on its way; rejects
 * with the ApiError (400 / 409 / 429 / network) after the door has shrunk back, so the page that
 * called it can show the error where the user is.
 */
export async function enterDebate({ idea, parentDebateId = null, parentScore = null, from, navigate, reduced = false }) {
  const run = launchDebate({ idea, parentDebateId });
  currentRun = run;
  preloadRoom().catch(() => {});
  await preloadDoor().catch(() => {}); // instant when the page preloaded it, as /new and saved verdicts do
  const rect = from?.getBoundingClientRect?.() ?? null;
  set({ phase: 'opening', rect: rect && { x: rect.left, y: rect.top, w: rect.width, h: rect.height }, title: idea.title, id: state.id + 1 });

  try {
    await Promise.all([run.ready, wait(reduced ? 300 : DUR.door * 1000 + 150)]);
  } catch (err) {
    run.abort();
    currentRun = null;
    door.close();
    await wait(reduced ? 200 : DUR.door * 1000);
    throw err;
  }
  if (currentRun !== run) {
    // The user left while the door was open.
    run.abort();
    return;
  }
  currentRun = null;
  pendingDebate.set({ idea, parentDebateId, parentScore, run });
  navigate('/debate', { state: { door: true } });
}
