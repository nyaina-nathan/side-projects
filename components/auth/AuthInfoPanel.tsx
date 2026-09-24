import { Brand } from "@/components/auth/Brand";
import { FeatureCard } from "@/components/auth/FeatureCard";

const FEATURES = [
  {
    marker: "01",
    title: "Track your projects",
    description:
      "A simple home for every side hustle. No sprints, no ceremony—just connect a repo and start.",
  },
  {
    marker: "02",
    title: "Follow every commit",
    description:
      "We pull your commit history from GitHub automatically and keep it in sync.",
  },
  {
    marker: "03",
    title: "Capture your notes",
    description:
      "Leave a quick note before you context-switch. Future-you will say thanks.",
  },
];

export function AuthInfoPanel() {
  return (
    <div className="flex flex-1 order-2 border-t border-neutral-900 bg-neutral-50 p-8 sm:p-10 lg:order-1 lg:border-t-0 lg:border-r lg:p-14">
      <div className="mx-auto flex w-full max-w-2xl flex-col justify-between gap-12">
        <Brand />

        <div className="flex flex-col gap-5">
          <span className="w-fit border border-neutral-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-900">
            Join us to build
          </span>
          <div className="flex flex-col gap-4">
            <h1 className="font-display text-4xl leading-[1.05] text-neutral-900 sm:text-5xl">
              Start your Journey
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-neutral-500">
              Link your GitHub, jot a sticky note, and let the AI bring
              future-you up to speed in seconds.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.marker} {...feature} />
          ))}
        </div>
      </div>
    </div>
  );
}
