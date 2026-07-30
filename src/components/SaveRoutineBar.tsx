"use client";

interface SaveRoutineBarProps {
  onSignIn: () => void;
}

export function SaveRoutineBar({ onSignIn }: SaveRoutineBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-rose-light bg-cream/95 px-4 py-4 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-normal text-charcoal">
            Save your routine and track your skin progress — it&apos;s free
          </p>
          <p className="text-xs text-muted">Sign in with Google or phone OTP to keep this routine forever.</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center justify-center rounded-full bg-rose px-5 py-2 text-sm text-inverse transition hover:bg-rose-dark"
          >
            Continue with Google / Phone
          </button>
        </div>
      </div>
    </div>
  );
}
