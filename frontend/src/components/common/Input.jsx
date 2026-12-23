import "./Common.css";

export default function Input({
  label,
  error,
  icon,
  id,
  className = "",
  ...props
}) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className={`field ${className}`}>
      {label && (
        <label className="field__label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="field__control">
        {icon && <span className="field__icon">{icon}</span>}
        <input
          id={inputId}
          className={`field__input ${icon ? "field__input--with-icon" : ""}`}
          {...props}
        />
      </div>
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}
