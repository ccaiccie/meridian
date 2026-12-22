import { useState } from 'react';
import { useUsers, useMe, useMutate } from '../../hooks/useApi';
import LoadError from '../../components/LoadError';
import Toast from '../../components/Toast';
import { useToast } from '../../hooks/useToast';
import { Link } from 'react-router-dom';
import { fmtDateTime, fmtExact } from '../../lib';
import Field from '../../components/Field';
import Modal from '../../components/Modal';

// Every change to an account asks for your own password, so an unlocked screen isn't enough to make one
function AccountForm({ title, help, request, body, submitLabel, busyLabel = 'Saving…', danger, onDone, onClose, children }) {
  const [current, setCurrent] = useState('');
  const [error, setError] = useState('');
  const mut = useMutate(['admin-users']);
  async function submit(e) {
    e.preventDefault();
    setError('');
    try { await mut.mutateAsync({ ...request, body: { ...body, current_password: current } }); onDone(); }
    catch (err) { setError(err.message); }
  }
  return (
    <Modal title={title} onClose={onClose}>
      {help && <p className="muted help" style={{ margin: '-8px 0 16px', fontSize: 13 }}>{help}</p>}
      <form onSubmit={submit}>
        {error && <div className="error-msg" role="alert">{error}</div>}
        {children}
        <Field label="Your own password, to confirm">
          <input type="password" autoComplete="current-password" autoFocus={!children} value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className={danger ? 'btn-danger' : ''} disabled={mut.isPending}>{mut.isPending ? busyLabel : submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

function AddUser(props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  return (
    <AccountForm title="New admin user" request={{ url: '/api/admin/users', method: 'POST' }} body={{ username, password }} submitLabel="Create user" busyLabel="Creating…" {...props}>
      <Field label="Username"><input autoFocus autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} required maxLength={100} /></Field>
      <Field label="Their password (min 10 characters)"><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} /></Field>
    </AccountForm>
  );
}

function ResetPassword({ user, ...props }) {
  const [password, setPassword] = useState('');
  return (
    <AccountForm title={`Reset password — ${user.username}`} help="They'll be signed out everywhere and need this new password." request={{ url: `/api/admin/users/${user.id}/password`, method: 'PUT' }} body={{ password }} submitLabel="Reset password" {...props}>
      <Field label="Their new password (min 10 characters)"><input type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} /></Field>
    </AccountForm>
  );
}

export default function Users() {
  const users = useUsers();
  const me = useMe();
  const { toasts, toast } = useToast();
  const [open, setOpen] = useState(null); // { form: 'add' | 'password' | '2fa' | 'delete', user }
  const close = () => setOpen(null);
  const done = (message) => () => { close(); toast(message); };

  if (users.isLoading) return <div className="spinner" />;
  return (
    <div className="card">
      <div className="card-head">
        <h2 className="card-title" style={{ margin: 0 }}>Admin users</h2>
        <button onClick={() => setOpen({ form: 'add' })}>+ Add user</button>
      </div>
      <LoadError query={users} what="users" />
      <div className="table-wrap">
        <table className="stack">
          <thead><tr><th>Username</th><th>2FA</th><th>Created</th><th>Last login</th><th></th></tr></thead>
          <tbody>
            {users.data?.map((u) => {
              const isMe = u.id === me.data?.userId;
              return (
                <tr key={u.id}>
                  <td className="cell-name">{u.username}{isMe && <span className="badge badge-unknown" style={{ marginLeft: 8 }}>you</span>}</td>
                  <td data-label="2FA">{u.totp_enabled ? <span className="badge badge-up">On</span> : <span className="muted" style={{ fontSize: 12 }}>Off</span>}</td>
                  <td className="muted" data-label="Created" style={{ fontSize: 12 }}>{new Date(u.created_at * 1000).toLocaleDateString()}</td>
                  <td className="muted" data-label="Last login" style={{ fontSize: 12 }} title={fmtExact(u.last_login)}>{u.last_login ? fmtDateTime(u.last_login) : 'Never'}</td>
                  <td>
                    <div className="row-actions">
                      {isMe ? <Link to="/settings?tab=account" className="btn-as-link">My account</Link> : (<>
                        <button className="btn-ghost btn-sm" onClick={() => setOpen({ form: 'password', user: u })}>Reset password</button>
                        {u.totp_enabled ? <button className="btn-ghost btn-sm" onClick={() => setOpen({ form: '2fa', user: u })}>Reset 2FA</button> : null}
                        <button className="btn-danger btn-sm" onClick={() => setOpen({ form: 'delete', user: u })}>Delete</button>
                      </>)}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open?.form === 'add' && <AddUser onClose={close} onDone={done('User created')} />}
      {open?.form === 'password' && <ResetPassword user={open.user} onClose={close} onDone={done('Password reset')} />}
      {open?.form === '2fa' && (
        <AccountForm title={`Turn off 2FA for ${open.user.username}?`} help="Use this if they lost their device and recovery codes. They'll be signed out and can set 2FA up again."
          request={{ url: `/api/admin/users/${open.user.id}/2fa`, method: 'DELETE' }} submitLabel="Turn off 2FA" danger onClose={close} onDone={done('2FA turned off')} />
      )}
      {open?.form === 'delete' && (
        <AccountForm title={`Delete ${open.user.username}?`} help="They will no longer be able to sign in."
          request={{ url: `/api/admin/users/${open.user.id}`, method: 'DELETE' }} submitLabel="Delete user" busyLabel="Deleting…" danger onClose={close} onDone={done('User deleted')} />
      )}
      <Toast toasts={toasts} />
    </div>
  );
}
