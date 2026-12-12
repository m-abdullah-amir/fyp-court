import Navbar from '../components/layout/Navbar.jsx';
import Footer from '../components/layout/Footer.jsx';
import Hero from '../components/landing/Hero.jsx';
import HowItWorks from '../components/landing/HowItWorks.jsx';
import PanelCards from '../components/landing/PanelCards.jsx';
import BentoGrid from '../components/landing/BentoGrid.jsx';
import CtaBand from '../components/landing/CtaBand.jsx';

export default function Landing() {
  return (
    <>
      <Navbar />
      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
        <Hero />
        <HowItWorks />
        <PanelCards />
        <BentoGrid />
        <CtaBand />
      </main>
      <Footer />
    </>
  );
}
