/** Thin indeterminate progress bar for "something is happening, no % available". */
export function IndeterminateProgressBar({ className = "" }: { className?: string }) {
  return (
    <div
      className={`h-0.5 w-full overflow-hidden bg-border ${className}`}
      role="progressbar"
      aria-label="Generating"
    >
      <div className="h-full w-1/3 animate-indeterminate-progress rounded-full bg-primary" />
    </div>
  )
}
