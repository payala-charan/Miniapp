import "./Common.css";

export default function GlassCard({
  children,
  className = "",
  variant = "default",
  padding = "md",
  interactive = false,
  ...props
}) {
  const classes = [
    "glass-card",
    variant === "strong" ? "glass-card--strong" : "",
    variant === "gradient" ? "glass-card--gradient" : "",
    `glass-card--pad-${padding}`,
    interactive ? "glass-card--interactive" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
}
