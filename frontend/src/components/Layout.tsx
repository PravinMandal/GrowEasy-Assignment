import { cn } from "@/lib/utils";

export function Header() {
  return (
    <header className="border-b border-ink-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            GE
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-ink-900">
              GrowEasy
            </p>
            <p className="text-xs text-ink-500">AI CSV Importer</p>
          </div>
        </div>
        <div className="hidden items-center gap-4 sm:flex">
          <a
            href="https://groweasy.ai"
            target="_blank"
            rel="noreferrer"
            className="text-sm text-ink-600 transition hover:text-brand-700"
          >
            groweasy.ai
          </a>
          <span className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1 text-xs font-medium text-ink-600">
            Software Developer Assignment
          </span>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-ink-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>Built for GrowEasy: intelligent CRM lead extraction from any CSV.</p>
        <p className="text-ink-400">Next.js, Express, OpenAI</p>
      </div>
    </footer>
  );
}

export function StepIndicator({
  current,
}: {
  current: "upload" | "preview" | "importing" | "results";
}) {
  const steps = [
    { id: "upload", label: "Upload" },
    { id: "preview", label: "Preview" },
    { id: "importing", label: "AI Extract" },
    { id: "results", label: "Results" },
  ] as const;

  const order = steps.map((s) => s.id);
  const currentIndex = order.indexOf(current);

  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {steps.map((step, index) => {
        const active = index === currentIndex;
        const done = index < currentIndex;
        return (
          <li
            key={step.id}
            className={cn(
              "rounded-xl border px-3 py-3 transition",
              active && "border-brand-600 bg-brand-50",
              done && "border-ink-200 bg-white",
              !active && !done && "border-ink-200 bg-white"
            )}
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                  active && "bg-brand-600 text-white",
                  done && "bg-ink-900 text-white",
                  !active && !done && "bg-ink-100 text-ink-500"
                )}
              >
                {index + 1}
              </span>
              <span
                className={cn(
                  "text-sm font-medium",
                  active ? "text-brand-800" : "text-ink-700"
                )}
              >
                {step.label}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
