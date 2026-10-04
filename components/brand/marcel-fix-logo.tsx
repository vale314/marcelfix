type MarcelFixLogoProps = {
  showTagline?: boolean;
  className?: string;
};

export function MarcelFixLogo({
  showTagline = true,
  className,
}: MarcelFixLogoProps) {
  return (
    <div
      className={["flex items-center gap-3", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        aria-hidden="true"
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="12" cy="12" r="7" />
          <path d="M12 8v8M8 12h8" strokeLinecap="round" />
        </svg>
      </div>

      <div>
        <p className="text-xl font-bold tracking-tight text-primary">
          MarcelFix
        </p>

        {showTagline && (
          <p className="text-xs text-muted-foreground">
            Gestión de reparaciones
          </p>
        )}
      </div>
    </div>
  );
}
