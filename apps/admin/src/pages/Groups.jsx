import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGroups, useMutate, useBatch } from '../hooks/useApi';
import LoadError from '../components/LoadError';
import Toast from '../components/Toast';
import { useToast } from '../hooks/useToast';
import { useConfirm } from '../components/ConfirmDialog';
import Toggle from '../components/Toggle';
import Field from '../components/Field';
import Modal from '../components/Modal';

const EMPTY = { name: '', description: '', sort_order: 0, is_public: 1 };

function GroupModal({ group, nextOrder, onSave, onClose }) {
  const [form, setForm] = useState(group || { ...EMPTY, sort_order: nextOrder });
  const [error, setError] = useState('');
  const mut = useMutate(['admin-groups', 'admin-targets']);

  function set(k, v) { setForm((f) => ({ ...f, [k]: v })); }

  async function submit(e) {
    e.preventDefault();
    try {
      if (group) {
        await mut.mutateAsync({ url: `/api/admin/groups/${group.id}`, method: 'PUT', body: { ...form, sort_order: Number(form.sort_order) } });
      } else {
        await mut.mutateAsync({ url: '/api/admin/groups', method: 'POST', body: { ...form, sort_order: Number(form.sort_order) } });
      }
      onSave();
    } catch (err) { setError(err.message); }
  }

  return (
    <Modal title={group ? 'Edit Group' : 'New Group'} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <div className="error-msg" role="alert">{error}</div>}
        <Field label="Name"><input value={form.name} onChange={(e) => set('name', e.target.value)} required maxLength={100} /></Field>
        <Field label="Description"><input maxLength={500} value={form.description || ''} onChange={(e) => set('description', e.target.value)} /></Field>
        <Toggle checked={!!form.is_public} onChange={(v) => set('is_public', v ? 1 : 0)}>Show on the public dashboard</Toggle>
        {!form.is_public && <div className="muted help" style={{ marginTop: -6, marginBottom: 12 }}>Private groups are still probed and alert you, but their names, hosts and results never appear on the public site, API, feed or badges.</div>}
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Groups() {
  const groups = useGroups();
  const { toasts, toast } = useToast();
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const ask = useConfirm();
  const deleteMut = useMutate(['admin-groups', 'admin-targets']);
  const order = useBatch(['admin-groups', 'admin-targets']);
  const enableMut = useMutate(['admin-groups', 'admin-targets']);

  if (groups.isLoading) return <div className="spinner" />;

  const sorted = [...(groups.data || [])].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  async function deleteGroup(g) {
    if (!(await ask({
      title: `Delete group "${g.name}"?`,
      message: `Every target in this group, and all of their probe history, will be permanently deleted.`,
      confirmLabel: 'Delete group', danger: true,
    }))) return;
    try {
      await deleteMut.mutateAsync({ url: `/api/admin/groups/${g.id}`, method: 'DELETE' });
      toast('Group deleted');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function setAllEnabled(g, enabled) {
    if (!enabled && !(await ask({
      title: `Disable all targets in "${g.name}"?`,
      message: 'They stop being probed, and you get no alerts for them, until they are enabled again.',
      confirmLabel: 'Disable all', danger: true,
    }))) return;
    try {
      const res = await enableMut.mutateAsync({ url: `/api/admin/groups/${g.id}/enabled`, method: 'PATCH', body: { enabled: enabled ? 1 : 0 } });
      toast(`${enabled ? 'Enabled' : 'Disabled'} ${res.updated} target${res.updated !== 1 ? 's' : ''}`);
    } catch (err) { toast(err.message, 'error'); }
  }

  async function applyOrder(newList) {
    try {
      await order.run(newList
        .map((g, i) => ({ url: `/api/admin/groups/${g.id}/order`, method: 'PUT', body: { sort_order: i }, unchanged: g.sort_order === i }))
        .filter((r) => !r.unchanged));
    } catch (err) { toast(err.message, 'error'); }
  }

  function move(g, delta) {
    const idx = sorted.findIndex((x) => x.id === g.id);
    const newIdx = idx + delta;
    if (newIdx < 0 || newIdx >= sorted.length) return;
    const next = [...sorted];
    next.splice(idx, 1);
    next.splice(newIdx, 0, g);
    applyOrder(next);
  }

  function handleDrop(toId) {
    if (!dragId || dragId === toId || order.isPending) return;
    const fromIdx = sorted.findIndex((g) => g.id === dragId);
    const toIdx = sorted.findIndex((g) => g.id === toId);
    const next = [...sorted];
    const [item] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, item);
    applyOrder(next);
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Groups</h1>
        <button onClick={() => setAdding(true)}>+ New Group</button>
      </div>

      <LoadError query={groups} what="groups" />

      <div className="card table-wrap">
        <table className="stack">
          <thead>
            <tr>
              <th style={{ width: 32 }}></th>
              <th>Name</th>
              <th>Description</th>
              <th>Targets</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((g, i) => (
              <tr
                key={g.id}
                draggable
                onDragStart={() => setDragId(g.id)}
                onDragOver={(e) => { e.preventDefault(); setDragOverId(g.id); }}
                onDrop={(e) => { e.preventDefault(); handleDrop(g.id); setDragId(null); setDragOverId(null); }}
                onDragEnd={() => { setDragId(null); setDragOverId(null); }}
                style={{
                  opacity: dragId === g.id ? 0.4 : 1,
                  outline: dragOverId === g.id && dragId !== g.id ? '2px solid var(--accent)' : undefined,
                  outlineOffset: '-2px',
                }}
              >
                <td
                  className="drag"
                  style={{ cursor: 'grab', color: 'var(--text-muted)', textAlign: 'center', fontSize: 16, userSelect: 'none' }}
                  title="Drag to reorder"
                >
                  ⠿
                </td>
                <td className="cell-name">{g.name}{!g.is_public && <span className="badge badge-unknown" style={{ marginLeft: 8 }} title="Not shown on the public dashboard">private</span>}</td>
                <td className="muted" data-label="Description">{g.description || '—'}</td>
                <td data-label="Targets">{g.target_count > 0 ? <Link to={`/targets?group=${g.id}`} title={`Show the targets in ${g.name}`}>{g.target_count}</Link> : 0}</td>
                <td>
                  <div className="row-actions">
                    <button className="btn-ghost btn-sm" onClick={() => move(g, -1)} disabled={i === 0 || order.isPending} title="Move up" aria-label={`Move ${g.name} up`}>↑</button>
                    <button className="btn-ghost btn-sm" onClick={() => move(g, 1)} disabled={i === sorted.length - 1 || order.isPending} title="Move down" aria-label={`Move ${g.name} down`}>↓</button>
                    {g.target_count > 0 && (
                      g.enabled_count === g.target_count
                        ? <button className="btn-ghost btn-sm" onClick={() => setAllEnabled(g, false)}>Disable all</button>
                        : <button className="btn-ghost btn-sm" onClick={() => setAllEnabled(g, true)}>Enable all</button>
                    )}
                    <button className="btn-ghost btn-sm" onClick={() => setEditing(g)}>Edit</button>
                    <button className="btn-danger btn-sm" onClick={() => deleteGroup(g)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {groups.data?.length === 0 && <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>No groups yet. Create one to start adding targets.</td></tr>}
          </tbody>
        </table>
      </div>

      {(adding || editing) && (
        <GroupModal
          group={editing}
          nextOrder={Math.max(-1, ...sorted.map((g) => g.sort_order)) + 1}
          onSave={() => { setAdding(false); setEditing(null); toast('Saved'); }}
          onClose={() => { setAdding(false); setEditing(null); }}
        />
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
