import { Heart } from "lucide-react";

export function Footer() {
  return (
    <footer className="w-full border-t border-[var(--border)] bg-[var(--surface-muted)] py-12 text-[var(--text-secondary)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          {/* Brand */}
          <div className="space-y-4 md:col-span-1">
            <img
              src="/speak-logo.png"
              alt="Speaky"
              className="h-9 w-36 object-contain"
            />
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              The global language-speaking platform for real conversations, live voice rooms, and real friendships.
            </p>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-4 uppercase tracking-wider">
              Product
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><a href="#features" className="hover:text-[var(--primary)] transition-colors">Live Voice Rooms</a></li>
              <li><a href="#features" className="hover:text-[var(--primary)] transition-colors">Language Exchange</a></li>
              <li><a href="#community" className="hover:text-[var(--primary)] transition-colors">Community Discover</a></li>
              <li><a href="#pricing" className="hover:text-[var(--primary)] transition-colors">Pricing Plans</a></li>
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-4 uppercase tracking-wider">
              Community
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><a href="#" className="hover:text-[var(--primary)] transition-colors">Guidelines</a></li>
              <li><a href="#" className="hover:text-[var(--primary)] transition-colors">Safety Center</a></li>
              <li><a href="#" className="hover:text-[var(--primary)] transition-colors">Support</a></li>
              <li><a href="#" className="hover:text-[var(--primary)] transition-colors">Blog</a></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-4 uppercase tracking-wider">
              Legal
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><a href="#" className="hover:text-[var(--primary)] transition-colors">Privacy Policy</a></li>
              <li><a href="#" className="hover:text-[var(--primary)] transition-colors">Terms of Service</a></li>
              <li><a href="#" className="hover:text-[var(--primary)] transition-colors">Cookie Preferences</a></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-[var(--border)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <p>© {new Date().getFullYear()} Speake. All rights reserved.</p>
          <p className="flex items-center gap-1">
            Made with <Heart className="w-3.5 h-3.5 text-[var(--danger)] fill-[var(--danger)]" /> for language speakers globally
          </p>
        </div>
      </div>
    </footer>
  );
}
