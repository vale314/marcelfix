type MarcelFixLogoProps = {
  showTagline?: boolean;
  compact?: boolean;
  className?: string;
};

export function MarcelFixLogo({
  showTagline = true,
  compact = false,
  className,
}: MarcelFixLogoProps) {
  return (
    <div
      className={["flex items-center", compact ? "gap-2.5" : "gap-3", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        aria-hidden="true"
        className={[
          "grid shrink-0 place-items-center bg-primary text-primary-foreground shadow-sm",
          compact ? "size-9 rounded-lg" : "size-11 rounded-xl",
        ].join(" ")}
      >
        <svg
          viewBox="0 0 24 24"
          className={compact ? "size-5" : "size-7"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="12" cy="12" r="7" />
          <path d="M12 8v8M8 12h8" strokeLinecap="round" />
        </svg>
      </div>

      <div>
        <p
          className={[
            "font-bold tracking-tight text-primary",
            compact ? "text-lg leading-5" : "text-xl",
          ].join(" ")}
        >
          MarcelFix
        </p>

        {showTagline && (
          <p
            className={[
              "text-muted-foreground",
              compact ? "text-[10px] leading-3" : "text-xs",
            ].join(" ")}
          >
            Gestión de reparaciones
          </p>
        )}
      </div>
    </div>
  );
}
