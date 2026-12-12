import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export interface FooterNavLink {
  label: string;
  href: string;
}

export interface PortfolioFooterProps {
  brandHandle?: string;
  tagline?: string;
  siteTitle?: string;
  navLinks?: FooterNavLink[];
  linkedinUrl?: string;
  githubUrl?: string;
  copyrightYear?: number;
}

const DEFAULT_NAV_LINKS: FooterNavLink[] = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Projects', href: '#projects' },
  { label: 'Skills', href: '#skills' },
  { label: 'Contact', href: '#contact' },
];

export function LinkedInIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

export function GitHubIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5c.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34c-.46-1.16-1.11-1.47-1.11-1.47c-.91-.62.07-.6.07-.6c1 .07 1.53 1.03 1.53 1.03c.87 1.52 2.34 1.07 2.91.83c.09-.65.35-1.09.63-1.34c-2.22-.25-4.55-1.11-4.55-4.92c0-1.11.38-2 1.03-2.71c-.1-.25-.45-1.29.1-2.64c0 0 .84-.27 2.75 1.02c.79-.22 1.65-.33 2.5-.33c.85 0 1.71.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02c.55 1.35.2 2.39.1 2.64c.65.71 1.03 1.6 1.03 2.71c0 3.82-2.34 4.66-4.57 4.91c.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
    </svg>
  );
}

export function PortfolioFooter({
  brandHandle = 'AkaX',
  tagline = 'Developer & Creator',
  siteTitle,
  navLinks = DEFAULT_NAV_LINKS,
  linkedinUrl = 'https://www.linkedin.com/in/akash-thakare-a5ab55392',
  githubUrl = 'https://github.com/akashhhh254/',
  copyrightYear = 2026,
}: PortfolioFooterProps) {
  const [detectedTitle, setDetectedTitle] = useState<string>(siteTitle || '');

  useEffect(() => {
    if (siteTitle) {
      setDetectedTitle(siteTitle);
      return;
    }
    if (typeof document !== 'undefined' && document.title) {
      const cleaned = document.title.split(/\s*[|\-—]\s*/)[0]?.trim();
      setDetectedTitle(cleaned || brandHandle);
    }
  }, [siteTitle, brandHandle]);

  const displaySiteTitle = detectedTitle || brandHandle;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-neutral-200 bg-white text-neutral-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        {/* Top Row: Identity, Quick Navigation, Social Links */}
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          {/* Brand & Dynamic Website Identity */}
          <div className="max-w-xs space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-950 font-display text-xs font-bold tracking-tight text-white">
                AX
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-base font-bold tracking-tight text-neutral-950">
                  {brandHandle}
                </span>
                {displaySiteTitle.toLowerCase() !== brandHandle.toLowerCase() && (
                  <span className="text-xs text-neutral-400">· {displaySiteTitle}</span>
                )}
              </div>
            </div>
            <p className="text-sm text-neutral-500">{tagline}</p>
          </div>

          {/* Quick Navigation Links */}
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-7 gap-y-3">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Social Profiles & Back to Top */}
          <div className="flex items-center gap-2.5">
            <a
              href={linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn profile"
              title="LinkedIn"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-blue-600"
            >
              <LinkedInIcon className="h-4 w-4" />
            </a>
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub profile"
              title="GitHub"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950"
            >
              <GitHubIcon className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>Top</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Ownership & Copyright */}
        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-neutral-100 pt-6 text-xs text-neutral-500 sm:flex-row sm:items-center">
          <p>
            &copy; {copyrightYear} {brandHandle}. All rights reserved.
          </p>
          <p>Designed &amp; Built by {brandHandle}</p>
        </div>
      </div>
    </footer>
  );
}
