import { Navbar } from "../components/landing/Navbar";
import HeroSection from "../components/landing/HeroSection";
import FeatureSection from "../components/landing/featureSection";
import LanguageExchangeSection from "../components/landing/LanguageExchangeSection";
import StateSection from "../components/landing/StateSection";
import PriceSection from "../components/landing/PriceSection";
import { Footer } from "../components/landing/Footer";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] flex flex-col font-sans">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <div id="features">
          <FeatureSection />
          <LanguageExchangeSection />
        </div>
        <div id="community">
          <StateSection />
        </div>
        <div id="pricing">
          <PriceSection />
        </div>
      </main>
      <Footer />
    </div>
  );
}
