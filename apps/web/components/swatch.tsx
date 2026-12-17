/** A dot in the color, or a striped one while the color hasn't been set. */
export function Swatch({ hex, className = "size-4" }: { hex?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-full border border-foreground/20 ${className}`}
      style={{
        background: hex ?? "repeating-linear-gradient(135deg, #fff 0 2px, #c3cad3 2px 4px)",
      }}
    />
  );
}
