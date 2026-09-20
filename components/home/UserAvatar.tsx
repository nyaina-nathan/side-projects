import Image from "next/image";

export function UserAvatar({
  initials,
  src,
  alt = "",
}: {
  initials: string;
  src?: string | null;
  alt?: string;
}) {
  const image = src && src.length > 0 ? src : null;

  if (image) {
    return (
      <Image
        src={image}
        alt={alt}
        width={112}
        height={112}
        className="size-28 shrink-0 border border-neutral-900 object-cover"
      />
    );
  }

  return (
    <span className="flex size-28 shrink-0 items-center justify-center border border-neutral-900 bg-neutral-900 text-4xl font-bold tracking-widest text-white">
      {initials}
    </span>
  );
}
