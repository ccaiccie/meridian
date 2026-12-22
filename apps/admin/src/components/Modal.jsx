import { useId, useLayoutEffect, useRef } from 'react';

// Every dialog in the admin panel. Built on the native <dialog>, which keeps keyboard focus inside,
// makes the page behind inert, closes only the topmost dialog on Escape and returns focus afterwards.
export default function Modal({ title, onClose, children, maxWidth, role }) {
  const ref = useRef(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="overlay"
      role={role}
      aria-labelledby={titleId}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}
      onClose={(e) => { if (e.target === e.currentTarget && !e.currentTarget.open) onClose(); }}
      // Close only when the press STARTED on the backdrop: selecting text in a field and letting go
      // outside the box also ends in a "click" on the backdrop, and used to throw the form away.
      onMouseDown={(e) => { pressedBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (e.target === e.currentTarget && pressedBackdrop.current) onClose(); }}
    >
      <div className="modal" style={maxWidth ? { maxWidth } : undefined}>
        <div className="modal-title" id={titleId}>{title}</div>
        {children}
      </div>
    </dialog>
  );
}
