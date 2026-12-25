import { ArrowRight, Moon, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import "../../components/common/Common.css";
import { usePointerParallax } from "../../hooks/usePointerParallax";
import { useTheme } from "../../hooks/useTheme";
import { GEMSTONES } from "../../styles/gemstones";
import FeatureShowcase from "./FeatureShowcase";
import HeroScene from "./HeroScene";
import "./Landing.css";

const SIGN_UP_PATH = "/auth?mode=register";
const LOG_IN_PATH = "/auth?mode=login";

export default function LandingPage() {
  const pageRef = usePointerParallax();
  const { theme, toggleTheme, gemstone, setGemstone } = useTheme();

  return (
    <div className="landing" ref={pageRef}>
      <div className="ambient-backdrop" aria-hidden="true">
        <div className="landing__orbs">
          <div className="ambient-orb ambient-orb-1" />
          <div className="ambient-orb ambient-orb-2" />
          <div className="ambient-orb ambient-orb-3" />
        </div>
        <div className="landing__glow" />
      </div>

      <header className="landing-nav">
        <Link to="/" className="landing-nav__brand" aria-label="Personal Tracker home">
          <span className="landing-nav__logo">PT</span>
          <span className="landing-nav__name">Personal Tracker</span>
        </Link>
        <nav className="landing-nav__actions" aria-label="Account">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          >
            {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
          </button>
          <Link to={LOG_IN_PATH} className="btn btn--secondary btn--sm">
            Log in
          </Link>
          <Link to={SIGN_UP_PATH} className="btn btn--primary btn--sm">
            Sign up
          </Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero__copy animate-fade-in">
            <h1>
              Your money, habits and notes, <em>all in one place.</em>
            </h1>
            <p>
              Personal Tracker keeps your spending, routines, documents and
              ideas together, so you always know where things stand.
            </p>
            <div className="landing-hero__actions">
              <Link to={SIGN_UP_PATH} className="btn btn--primary btn--lg">
                Create your account <ArrowRight size={18} />
              </Link>
              <a href="#features" className="btn btn--secondary btn--lg">
                See what&apos;s inside
              </a>
            </div>
          </div>
          <HeroScene />
        </section>

        <FeatureShowcase />

        <section className="landing-section landing-themes">
          <h2>Make it yours</h2>
          <p>Pick a gemstone and the whole app changes colour. Try one now.</p>
          <div className="landing-themes__list" role="group" aria-label="Colour theme">
            {GEMSTONES.map((gem) => (
              <button
                key={gem.id}
                type="button"
                className="landing-swatch"
                aria-pressed={gemstone === gem.id}
                onClick={() => setGemstone(gem.id)}
              >
                <i style={{ background: gem.swatch }} />
                {gem.name}
              </button>
            ))}
          </div>
        </section>

        <section className="landing-section landing-cta">
          <h2>Start with today</h2>
          <p>Add one expense or one habit, and build from there.</p>
          <Link to={SIGN_UP_PATH} className="btn btn--primary btn--lg">
            Sign up <ArrowRight size={18} />
          </Link>
          <p className="landing-cta__login">
            Already have an account? <Link to={LOG_IN_PATH}>Log in</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
