import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Side Projects · Remember where you left off",
  description:
    "Stop spending 30 minutes re-reading old commit messages to remember what you were doing. Side Projects brings you back up to speed in seconds.",
};

const container = "mx-auto w-full max-w-5xl px-4 sm:px-8";

const label =
  "text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400";

const button =
  "inline-flex h-11 items-center justify-center border border-neutral-900 bg-neutral-900 px-6 text-xs font-bold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-neutral-900";

const card =
  "border border-neutral-900 bg-white p-6 shadow-[4px_4px_0_0_var(--color-neutral-900)] transition hover:-translate-y-1";

export default function LandingPage() {
  return (
    <div className="flex min-h-svh flex-col bg-neutral-100 bg-grid">
      <nav className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-100">
        <div
          className={`${container} flex items-center justify-between py-4`}
        >
          <Link
            href="/"
            className="font-display text-2xl leading-none text-neutral-900"
          >
            Side Projects
          </Link>
          <div className="flex items-center gap-6">
            <Link
              href="#features"
              className="hidden text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-neutral-900 sm:inline"
            >
              Features
            </Link>
            <Link
              href="#pricing"
              className="hidden text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-neutral-900 sm:inline"
            >
              Pricing
            </Link>
            <Link href="/register" className={button}>
              Sign up free
            </Link>
          </div>
        </div>
      </nav>

      <main className="flex-1">
        <section className="px-4 py-20 text-center sm:px-8">
          <div className={container}>
            <span className={label}>{"// welcome"}</span>
            <h1 className="mt-4 font-display text-4xl leading-none text-neutral-900 sm:text-5xl lg:text-6xl">
              Remember where you left off —{" "}
              <span className="text-amber-500">instantly</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-neutral-500 sm:text-lg">
              Stop spending 30 minutes re-reading old commit messages to
              remember what you were doing. Side Projects brings you back up to
              speed in seconds.
            </p>
            <div className="mt-10">
              <Link href="/register" className={button}>
                Sign up free
              </Link>
            </div>
            <p className="mt-4 text-xs text-neutral-400">
              No credit card required. Get 3 projects and 1 AI summary per day.
            </p>
          </div>
        </section>

        <section id="features" className="px-4 py-20 sm:px-8">
          <div className={container}>
            <span className={label}>{"// how it works"}</span>
            <h2 className="mt-2 font-display text-3xl text-neutral-900 sm:text-4xl">
              How it works
            </h2>
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              <FeatureCard
                emoji="🔗"
                title="Connect GitHub"
                description="Link your repo once. We pull your commit history automatically and keep it in sync. No webhooks, no complicated setup."
              />
              <FeatureCard
                emoji="📝"
                title="Leave a note"
                description="Before you context-switch, jot down your thoughts. “Fix that auth bug” or “test the new dashboard”—whatever helps future-you remember."
              />
              <FeatureCard
                emoji="🧠"
                title="AI re-entry summary"
                description="Open the project weeks later. Our AI reads your commits, your notes, and the README to give you instant context. That “oh yes!” moment, automated."
              />
              <FeatureCard
                emoji="⚡"
                title="No project management overhead"
                description="This isn't Linear or Plane. No sprints, no ceremony. Just a simple dashboard for your side hustles."
              />
            </div>
          </div>
        </section>

        <section id="pricing" className="px-4 py-20 sm:px-8">
          <div className={container}>
            <span className={label}>{"// pricing"}</span>
            <h2 className="mt-2 font-display text-3xl text-neutral-900 sm:text-4xl">
              Pricing so simple it&apos;s boring
            </h2>
            <div className="mt-10 mx-auto w-full max-w-md">
              <div className="border-2 border-neutral-900 bg-white p-8 shadow-[8px_8px_0_0_var(--color-neutral-900)]">
                <p className="font-display text-2xl text-neutral-900">Free</p>
                <div className="mt-2 flex items-baseline justify-center gap-2">
                  <span className="font-display text-5xl leading-none text-neutral-900">
                    $9.99
                  </span>
                  <span className="text-sm text-neutral-400">/month</span>
                </div>
                <ul className="mt-8 space-y-4 text-left text-sm text-neutral-600">
                  <PricingFeature>
                    <strong className="text-neutral-900">Unlimited projects</strong> to
                    manage
                  </PricingFeature>
                  <PricingFeature>
                    <strong className="text-neutral-900">10 AI summaries</strong>{" "}
                    per day
                  </PricingFeature>
                  <PricingFeature>
                    <strong className="text-neutral-900">
                      GitHub integration
                    </strong>{" "}
                    included
                  </PricingFeature>
                  <PricingFeature>
                    <strong className="text-neutral-900">Sticky notes</strong>{" "}
                    for each project
                  </PricingFeature>
                  <PricingFeature>No ads, no tracking</PricingFeature>
                </ul>
                <div className="mt-10 text-center">
                  <Link href="/register" className={button}>
                    Start for free
                  </Link>
                </div>
                <p className="mt-4 text-center text-xs text-neutral-400">
                  Everything you need to stay on top of your side projects.
                </p>

                
          </div>
          </div>
          </div>
        </section>


        
        <section className="px-4 py-20 sm:px-8">
          <div className={container}>
            <span className={label}>{"// screenshots"}</span>
            <h2 className="mt-2 font-display text-3xl text-neutral-900 sm:text-4xl">
              See it in action
            </h2>
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              <ScreenshotImage src="/dashboard.png" label="Project dashboard" />
              <ScreenshotImage src="/notes.png" label="Sticky note editor" />
              <ScreenshotImage src="/summary.png" label="AI summary view" />
              <ScreenshotImage src="/github.png" label="GitHub sync status" />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200 bg-neutral-100 px-4 py-10 sm:px-8">
        <div className={container}>
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <span className="font-display text-2xl text-neutral-900">
              Side Projects
            </span>
            <div className="flex flex-wrap items-center gap-6">
              <a
                href="#"
                className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-neutral-900"
              >
                Docs
              </a>
              <a
                href="#"
                className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-neutral-900"
              >
                Twitter
              </a>
              <a
                href="#"
                className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:text-neutral-900"
              >
                Email
              </a>
            </div>
          </div>
          <p className="mt-8 text-[13px] text-neutral-400">
            © 2026 Side Projects. Built by devs, for devs.
          </p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  emoji,
  title,
  description,
}: {
  emoji: string;
  title: string;
  description: string;
}) {
  return (
    <div className={`${card} flex flex-col gap-3`}>
      <span className="text-2xl">{emoji}</span>
      <h3 className="text-lg font-bold tracking-tight text-neutral-900">
        {title}
      </h3>
      <p className="text-sm leading-relaxed text-neutral-500">{description}</p>
    </div>
  );
}

function PricingFeature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="text-neutral-900">✓</span>
      <span>{children}</span>
    </li>
  );
}

function ScreenshotImage({
  src,
  label,
}: {
  src: string;
  label: string;
}) {
  return (
    <div className="border border-neutral-900 bg-white p-2 shadow-[4px_4px_0_0_var(--color-neutral-900)]">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100">
        <Image
          src={src}
          alt={label}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          className="object-cover"
        />
      </div>
      <p className="mt-2 text-center text-xs font-bold uppercase tracking-[0.14em] text-neutral-500">
        {label}
      </p>
    </div>
  );
}
