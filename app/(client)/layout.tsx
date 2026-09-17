export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-neutral-100 bg-grid p-4 sm:p-8">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}
