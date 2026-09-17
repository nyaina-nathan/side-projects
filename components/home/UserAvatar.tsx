export function UserAvatar({ initials }: { initials: string }) {
  return (
    <span className="flex size-28 shrink-0 items-center justify-center border border-neutral-900 bg-neutral-900 text-4xl font-bold tracking-widest text-white">
      {initials}
    </span>
  );
}
