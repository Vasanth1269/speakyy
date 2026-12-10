import { useNavigate } from "react-router-dom";
import { Globe } from "lucide-react";

export function Navbar() {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--border)] bg-[var(--background)]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex cursor-pointer items-center" onClick={() => navigate('/')}>
          <img
            src="/speak-logo.png"
            alt="Speaky"
            className="h-10 w-40 object-contain"
          />
        </div>

        {/* Links */}
        <nav className="hidden md:flex items-center space-x-8">
          <a href="#features" className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
            Features
          </a>
          <a href="#community" className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
            Community
          </a>
          <a href="#pricing" className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
            Pricing
          </a>
        </nav>

        {/* Actions */}
        <div className="flex items-center space-x-4">
          <button className="hidden sm:inline-flex items-center space-x-1 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3 py-2 rounded-lg transition-colors cursor-pointer">
            <Globe className="h-4 w-4 mr-1 text-[var(--secondary)]" />
            <span>English</span>
          </button>

          <button
            onClick={() => navigate('/auth')}
            className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] px-4 py-2 rounded-lg transition-colors cursor-pointer"
          >
            Sign In
          </button>

          <button
            onClick={() => navigate('/auth')}
            className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-md transition-all hover:scale-[1.02] cursor-pointer"
          >
            Join Now
          </button>
        </div>
      </div>
    </header>
  );
}
