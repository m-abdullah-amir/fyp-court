import { useCallback, useState } from 'react';

/** Error shake: call shake() to replay the 300 ms translateX keyframes on an element. */
export function useShake() {
  const [shaking, setShaking] = useState(false);
  const shake = useCallback(() => {
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
  }, []);
  const onAnimationEnd = useCallback(() => setShaking(false), []);
  return { shaking, shake, onAnimationEnd };
}
