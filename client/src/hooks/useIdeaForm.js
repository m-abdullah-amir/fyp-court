import { useCallback, useMemo, useState } from 'react';
import { validateIdea } from '../lib/validators.js';

// `document`: the project PDF the panel will read ({ name, pages, brief, summarized }), or null.
export const EMPTY_IDEA = { title: '', problem: '', targetUsers: '', techStack: '', domain: '', document: null };
const FIELD_COUNT = 5;

/**
 * Values + validation for the idea form. Errors show for a field once it has been touched
 * (blurred) or after a submit attempt; server field errors (400) are shown until edited.
 */
export function useIdeaForm(initial = EMPTY_IDEA) {
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});

  const allErrors = useMemo(() => validateIdea(values), [values]);

  const errors = useMemo(() => {
    const shown = {};
    for (const [name, message] of Object.entries(allErrors)) {
      if (submitted || touched[name]) shown[name] = message;
    }
    return { ...shown, ...serverErrors };
  }, [allErrors, submitted, touched, serverErrors]);

  const setField = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setServerErrors((e) => {
      if (!e[name]) return e;
      const { [name]: _removed, ...rest } = e;
      return rest;
    });
  }, []);

  const touch = useCallback((name) => setTouched((t) => (t[name] ? t : { ...t, [name]: true })), []);

  const reset = useCallback((next = EMPTY_IDEA) => {
    setValues(next);
    setTouched({});
    setSubmitted(false);
    setServerErrors({});
  }, []);

  const isValid = Object.keys(allErrors).length === 0;

  /** Marks the form as submitted (shows every error). Returns true when it is valid. */
  const attemptSubmit = useCallback(() => {
    setSubmitted(true);
    return isValid;
  }, [isValid]);

  return {
    values,
    setValues,
    setField,
    touch,
    errors,
    allErrors,
    isValid,
    validCount: FIELD_COUNT - Object.keys(allErrors).length,
    fieldCount: FIELD_COUNT,
    attemptSubmit,
    setServerErrors,
    reset,
  };
}
