export default function RootLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-rose-light border-t-rose" />
        <p className="text-sm text-muted">Loading…</p>
      </div>
    </div>
  );
}
