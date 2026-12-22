import { createContext, useCallback, useContext, useState } from 'react';
import Modal from './Modal';

// Promise-based replacement for window.confirm(): `if (!(await confirm({...}))) return;`
// Browser dialogs are suppressed in some embedded/PWA contexts and can't say what is
// about to be lost, so this one names the thing and styles destructive actions.
const Ctx = createContext(() => Promise.resolve(false));

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);

  const confirm = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);
  const close = (value) => { state.resolve(value); setState(null); };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {state && (
        <Modal title={state.title || 'Are you sure?'} maxWidth={420} role="alertdialog" onClose={() => close(false)}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{state.message}</div>
          <div className="modal-actions">
            {/* First in the dialog, so it takes the initial focus: a stray Enter must not delete anything */}
            <button className="btn-ghost" onClick={() => close(false)}>{state.cancelLabel || 'Cancel'}</button>
            <button className={state.danger ? 'btn-danger' : ''} onClick={() => close(true)}>
              {state.confirmLabel || 'Confirm'}
            </button>
          </div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);
