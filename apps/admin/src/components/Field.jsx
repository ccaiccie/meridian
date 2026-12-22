import { Children, cloneElement, useId } from 'react';

// A labelled form control. The first child is the control; anything after it is help text.
export default function Field({ label, style, children }) {
  const id = useId();
  const [control, ...rest] = Children.toArray(children);
  return (
    <div className="field" style={style}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(control, { id })}
      {rest}
    </div>
  );
}
