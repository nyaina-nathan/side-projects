import { Brand } from "@/components/auth/Brand";
import { FeatureCard } from "@/components/auth/FeatureCard";

const FEATURES = [
  {
    marker: "1",
    title: "Track your projects",
    description: "Placeholder text describing this feature in a sentence or two.",
  },
  {
    marker: "2",
    title: "Follow every commit",
    description: "Placeholder text describing this feature in a sentence or two.",
  },
  {
    marker: "3",
    title: "Capture your notes",
    description: "Placeholder text describing this feature in a sentence or two.",
  },
];

export function AuthInfoPanel() {
  return (
    <div className="flex flex-1 border-b border-neutral-200 bg-neutral-50 p-8 sm:p-10 lg:border-r lg:border-b-0 lg:p-16">
      <div className="mx-auto flex w-full max-w-2xl flex-col justify-between gap-10">
        <Brand />

        <div className="flex flex-col gap-5">
          <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-700 ring-1 ring-neutral-200">
            Join Us to Build 👷‍♀️
          </span>
          <div className="flex flex-col gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
              Start your Journey
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-neutral-500">
              Placeholder subtitle describing the product and what you can do
              once you create an account.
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
