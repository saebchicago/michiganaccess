/**
 * EPA lists this gap on its own known data problems page (checked 2026-12-22),
 * so every place that shows ECHO counts for Michigan says it too.
 */
export function EchoMichiganNote({ className }: { className?: string }) {
  return (
    <p className={className ?? "text-[10px] text-muted-foreground"}>
      EPA reports that Michigan Clean Air Act data in ECHO is current only as of
      December 5, 2024, and that some Clean Water Act records may not match the
      state's. See{" "}
      <a href="https://echo.epa.gov/node/61" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">
        EPA's known data problems
      </a>{" "}
      and, for current state records,{" "}
      <a href="https://mienviro.michigan.gov/ncore/external/home" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">
        EGLE's MiEnviro Portal
      </a>
      .
    </p>
  );
}
