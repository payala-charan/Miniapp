import "./Common.css";

export default function Skeleton({
  width = "100%",
  height = 18,
  radius = "10px",
  className = "",
}) {
  return (
    <div
      className={`skeleton ${className}`}
      style={{
        width,
        height: typeof height === "number" ? `${height}px` : height,
        borderRadius: radius,
      }}
      aria-hidden="true"
    />
  );
}
