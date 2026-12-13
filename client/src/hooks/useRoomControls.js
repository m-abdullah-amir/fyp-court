import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { sound } from '../lib/sound.js';
import { voice } from '../lib/voices.js';

/** Sound toggle (off by default). Turning it on creates or resumes the audio context. */
export function useSoundToggle() {
  const [on, setOn] = useState(sound.isOn());
  const toggle = useCallback(async () => {
    if (sound.isOn()) {
      sound.disable();
      setOn(false);
    } else {
      setOn(await sound.enable());
    }
  }, []);
  return { on, toggle, supported: sound.supported() };
}

/**
 * Panelist voices (off by default, remembered). `supported` is false where the browser cannot speak
 * or has no voices; it can turn true a moment after load, when the browser lists its voices.
 * Turning voices on is a click or key press, so the browser lets the panel speak from then on.
 */
export function useVoiceToggle() {
  const read = () => ({ on: voice.isOn(), supported: voice.supported() });
  const [state, setState] = useState(read);
  useEffect(() => {
    setState(read());
    return voice.subscribe(() => setState(read()));
  }, []);
  const toggle = useCallback(() => {
    voice.setOn(!voice.isOn());
    if (voice.isOn()) voice.warmUp();
  }, []);
  return { ...state, toggle };
}

/** Full screen for the projector. `supported` is false where the browser has no Fullscreen API. */
export function useFullscreen() {
  const supported = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));

  useEffect(() => {
    const onChange = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggle = useCallback(() => {
    if (!supported) return;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }, [supported]);

  return { supported, active, toggle };
}

/**
 * Room keys: Space (next speaker), F (full screen), M (sound), V (voices). Ignored while a field, button or
 * link has focus, while a dialog is open, and with modifier keys.
 */
export function useRoomKeys(handlers, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = document.activeElement;
      if (el?.closest?.('input, textarea, select, button, a, [contenteditable="true"], [role="dialog"]')) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === ' ' && handlers.next) {
        e.preventDefault();
        handlers.next();
      } else if (key === 'f' && handlers.fullscreen) {
        handlers.fullscreen();
      } else if (key === 'm' && handlers.sound) {
        handlers.sound();
      } else if (key === 'v' && handlers.voice) {
        handlers.voice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers, enabled]);
}

const STEPS = [1, 0.93, 0.87, 0.81, 0.76, 0.71];

/**
 * Speech fitting: never clip. When the text overflows its box, step the font size down; at the
 * smallest step, let the box scroll and follow the newest line. `resetKey` starts over (new speaker).
 */
export function useFitText(ref, resetKey, contentKey) {
  const [step, setStep] = useState(0);
  const [scrolls, setScrolls] = useState(false);

  useLayoutEffect(() => {
    setStep(0);
    setScrolls(false);
  }, [resetKey]);

  useEffect(() => {
    const onResize = () => {
      setStep(0);
      setScrolls(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const overflows = el.scrollHeight > el.clientHeight + 1;
    if (!overflows) return;
    if (step < STEPS.length - 1) setStep(step + 1);
    else {
      if (!scrolls) setScrolls(true);
      el.scrollTop = el.scrollHeight;
    }
  }, [ref, step, scrolls, contentKey]);

  return { scale: STEPS[step], scrolls };
}
