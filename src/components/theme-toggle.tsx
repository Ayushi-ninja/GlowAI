"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({
  className = "",
  variant = "default",
}: {
  className?: string;
  variant?: "default" | "glass";
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";
  const isGlass = variant === "glass";

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={`inline-flex items-center rounded-full p-0.5 ${
        isGlass
          ? "border border-inverse/25 bg-inverse/10"
          : "border border-rose-light bg-surface/60"
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => setTheme("light")}
        aria-label="Light mode"
        aria-pressed={mounted ? !isDark : undefined}
        title="Light mode"
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs transition-colors ${
          mounted && !isDark
            ? "bg-rose text-inverse shadow-sm"
            : isGlass
            ? "text-inverse/65 hover:text-inverse"
            : "text-muted hover:text-charcoal"
        }`}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden sm:inline">Light</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        aria-label="Dark mode"
        aria-pressed={mounted ? isDark : undefined}
        title="Dark mode"
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs transition-colors ${
          mounted && isDark
            ? "bg-rose text-inverse shadow-sm"
            : isGlass
            ? "text-inverse/65 hover:text-inverse"
            : "text-muted hover:text-charcoal"
        }`}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden sm:inline">Dark</span>
      </button>
    </div>
  );
}
