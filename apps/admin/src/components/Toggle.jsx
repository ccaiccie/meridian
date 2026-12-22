// A switch. With children it renders its own clickable text; without, pass `label` for screen readers.
export default function Toggle({ checked, onChange, disabled, label, children }) {
  const input = <input type="checkbox" role="switch" aria-label={children ? undefined : label} checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />;
  if (!children) return <label className="toggle">{input}<span className="toggle-slider" /></label>;
  return (
    <label className="field toggle-row">
      <span className="toggle">{input}<span className="toggle-slider" /></span>
      <span>{children}</span>
    </label>
  );
}
