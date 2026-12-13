import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AboutSection } from '../components/landing/AboutSection';
import { FaqSection } from '../components/landing/FaqSection';
import { FieldsSection } from '../components/landing/FieldsSection';
import { Footer } from '../components/landing/Footer';
import { HeroSection } from '../components/landing/HeroSection';
import { Navbar } from '../components/landing/Navbar';
import { StepsSection } from '../components/landing/StepsSection';
import { WhyUsSection } from '../components/landing/WhyUsSection';

export function LandingPage() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const target = document.querySelector(location.hash);
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.hash]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <AboutSection />
        <FieldsSection showAllLink />
        <StepsSection />
        <WhyUsSection />
        <FaqSection />
      </main>
      <Footer />
    </div>
  );
}
