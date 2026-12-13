import Navbar from '../components/layout/Navbar.jsx';
import Footer from '../components/layout/Footer.jsx';
import CourtyardHero from '../components/landing/CourtyardHero.jsx';
import LitPath from '../components/landing/LitPath.jsx';
import SampleVerdict from '../components/landing/SampleVerdict.jsx';
import ClosingCta from '../components/landing/ClosingCta.jsx';
import { useNightTheme } from '../hooks/useTheme.js';

/** The landing page: "Courtyard after dark". */
export default function Landing() {
  useNightTheme();
  return (
    <>
      <Navbar overlay />
      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
        <CourtyardHero />
        <LitPath />
        <SampleVerdict />
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
