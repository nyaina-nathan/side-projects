export function FeatureCard({
  marker,
  title,
  description,
}: {
  marker: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-4">
      <span className="flex size-8 items-center justify-center rounded-full bg-neutral-900 text-xs font-medium text-white">
        {marker}
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-neutral-900">{title}</p>
        <p className="text-xs leading-relaxed text-neutral-500">
          {description}
        </p>
      </div>
    </div>
  );
}
