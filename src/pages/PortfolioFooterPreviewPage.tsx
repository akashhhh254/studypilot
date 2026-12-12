import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PortfolioFooter } from '../components/PortfolioFooter';

export function PortfolioFooterPreviewPage() {
  return (
    <div id="home" className="min-h-screen flex flex-col justify-between bg-white text-neutral-950">
      <header className="border-b border-neutral-200 bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <span className="font-display text-sm font-bold tracking-tight text-neutral-950">
            AkaX · Portfolio Footer Preview
          </span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to StudyPilot
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6 space-y-12">
        <section id="about" className="border-b border-neutral-100 pb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">About</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-neutral-950">
            AkaX — Developer &amp; Creator
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-600">
            Scroll down to test the responsive portfolio footer, quick section anchors, social
            links, dynamic website title detection, and smooth Back to Top scroll.
          </p>
        </section>

        <section id="projects" className="border-b border-neutral-100 pb-8">
          <h2 className="font-display text-lg font-semibold text-neutral-950">Projects</h2>
          <p className="mt-2 text-sm text-neutral-600">
            Showcasing web applications, full-stack products, and productivity platforms.
          </p>
        </section>

        <section id="skills" className="border-b border-neutral-100 pb-8">
          <h2 className="font-display text-lg font-semibold text-neutral-950">Skills</h2>
          <p className="mt-2 text-sm text-neutral-600">
            React, TypeScript, Tailwind CSS, Node.js, Firebase, and Cloud Databases.
          </p>
        </section>

        <section id="contact" className="pb-4">
          <h2 className="font-display text-lg font-semibold text-neutral-950">Contact</h2>
          <p className="mt-2 text-sm text-neutral-600">
            Connect via LinkedIn or GitHub using the footer links below.
          </p>
        </section>
      </main>

      <PortfolioFooter />
    </div>
  );
}
