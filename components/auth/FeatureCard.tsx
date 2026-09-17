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
    <div className="flex flex-col gap-4 border border-neutral-300 bg-white p-4">
      <span className="text-[10px] font-bold tracking-[0.22em] text-neutral-400">
        [{marker}]
      </span>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-bold tracking-tight text-neutral-900">
          {title}
        </p>
        <p className="text-xs leading-relaxed text-neutral-500">
          {description}
        </p>
      </div>
    </div>
  );
}
