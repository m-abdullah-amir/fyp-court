import { startTransition, useEffect, useState } from 'react';
import Navbar from '../components/layout/Navbar.jsx';
import Footer from '../components/layout/Footer.jsx';
import CourtyardHero from '../components/landing/CourtyardHero.jsx';
import LitPath from '../components/landing/LitPath.jsx';
import SampleVerdict from '../components/landing/SampleVerdict.jsx';
import ClosingCta from '../components/landing/ClosingCta.jsx';

/**
 * The landing page: "Courtyard after dark".
 * The hero renders first; the sections below it follow in a transition, which React renders in
 * short slices, so the first paint is quick and the page never blocks for long while it fills in.
 * A link straight to a section (/#how) renders everything at once so the browser can scroll to it.
 */
export default function Landing() {
  const [rest, setRest] = useState(() => Boolean(window.location.hash));
  useEffect(() => {
    if (rest) return undefined;
    const frame = requestAnimationFrame(() => startTransition(() => setRest(true)));
    return () => cancelAnimationFrame(frame);
  }, [rest]);

  return (
    <>
      <Navbar overlay />
      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
        <CourtyardHero />
        {rest && (
          <>
            <LitPath />
            <SampleVerdict />
            <ClosingCta />
          </>
        )}
      </main>
      {rest && <Footer />}
    </>
  );
}
