import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTargets, useGroups, useSettings, useMutate, useBatch, apiFetch } from '../hooks/useApi';
import Toggle from '../components/Toggle';
import Toast from '../components/Toast';
import LoadError from '../components/LoadError';
import TargetModal from '../components/TargetModal';
import { useConfirm } from '../components/ConfirmDialog';
import { PROBE_TYPES, lastGroup, rememberGroup } from '../lib';
import { useToast } from '../hooks/useToast';
import Field from '../components/Field';
import Modal from '../components/Modal';

const ALL_STATUSES = ['UP', 'DEGRADED', 'DOWN', 'MAINTENANCE', 'UNKNOWN', 'DISABLED'];
// What the status filter goes by. The same split as the dashboard tiles, so a tile's number matches the list it opens
const filterStatus = (t) => (!t.enabled ? 'DISABLED' : t.in_maintenance ? 'MAINTENANCE' : t.status);
const STATUS_CLASS = { UP: 'badge-up', DEGRADED: 'badge-degraded', DOWN: 'badge-down', MAINTENANCE: 'badge-maint', UNKNOWN: 'badge-unknown' };

function parseBulkLines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const sepIdx = line.indexOf(' : ');
      if (sepIdx !== -1) {
        return { name: line.slice(0, sepIdx).trim(), host: line.slice(sepIdx + 3).trim() };
      }
      return { name: line, host: line };
    })
    .filter((t) => t.host);
}

function BulkModal({ groups, defaults, onSave, onClose }) {
  const [groupId, setGroupId] = useState(() => lastGroup(groups));
  const [probeType, setProbeType] = useState('icmp');
  const [interval, setInterval] = useState(defaults?.default_probe_interval ?? 60);
  const [packetCount, setPacketCount] = useState(defaults?.default_packet_count ?? 10);
  const [text, setText] = useState('');
  const mut = useMutate(['admin-targets', 'admin-groups']);

  const [error, setError] = useState('');
  const parsed = parseBulkLines(text);
  const typeInfo = PROBE_TYPES.find((t) => t.value === probeType) || PROBE_TYPES[0];

  function handleGroupChange(v) {
    setGroupId(v);
    rememberGroup(v);
  }

  async function submit(e) {
    e.preventDefault();
    if (!groupId || parsed.length === 0) return;
    const targets = parsed.map((t) => ({
      group_id: Number(groupId),
      name: t.name,
      host: t.host,
      probe_type: probeType,
      interval_seconds: Number(interval),
      packet_count: Number(packetCount),
      enabled: 1,
    }));
    setError('');
    try {
      await mut.mutateAsync({ url: '/api/admin/targets/bulk', method: 'POST', body: { targets } });
      onSave(parsed.length);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Modal title="Bulk Add Targets" onClose={onClose} maxWidth={560}>
      <form onSubmit={submit}>
        {error && <div className="error-msg" role="alert">{error}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Group">
            <select value={groupId} onChange={(e) => handleGroupChange(e.target.value)} required>
              <option value="">— select group —</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <Field label="Probe Type">
            <select value={probeType} onChange={(e) => setProbeType(e.target.value)}>
              {PROBE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Interval (seconds)">
            <input type="number" min={5} max={3600} value={interval} onChange={(e) => setInterval(e.target.value)} />
          </Field>
          {(probeType === 'icmp' || probeType === 'icmp6' || probeType === 'tcp') && (
            <Field label="Packet Count">
              <input type="number" min={1} max={100} value={packetCount} onChange={(e) => setPacketCount(e.target.value)} />
            </Field>
          )}
        </div>

        <Field label={<>Hosts — one per line. Optionally prefix with a name: <code style={{ fontSize: 11, color: 'var(--text-muted)' }}>My Router : 192.168.1.1</code></>}>
          <textarea
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`${typeInfo.example}\nMy Server : ${typeInfo.example}`}
            style={{ fontFamily: 'monospace', fontSize: 12, resize: 'vertical' }}
          />
        </Field>

        {parsed.length > 0 && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 14 }}>
            {parsed.length} target{parsed.length !== 1 ? 's' : ''} ready to add
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={mut.isPending || parsed.length === 0 || !groupId}>
            {mut.isPending ? 'Adding…' : `Add ${parsed.length || ''} target${parsed.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Targets() {
  const targets = useTargets();
  const groups = useGroups();
  const settings = useSettings(); // defaults for new targets
  const { toasts, toast } = useToast();
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [bulkAdding, setBulkAdding] = useState(false);
  // The filters live in the address, so other pages can link to a filtered list and Back returns to it
  const [params, setParams] = useSearchParams();
  const filterGroup = params.get('group') || '';
  const search = params.get('q') || '';
  const statusFilter = new Set((params.get('status') || '').split(',').filter((s) => ALL_STATUSES.includes(s)));
  const [selected, setSelected] = useState(new Set());
  const [runningTrace, setRunningTrace] = useState(new Set());
  const ask = useConfirm();
  const toggleMut = useMutate(['admin-targets', 'admin-groups']);
  const deleteMut = useMutate(['admin-targets', 'admin-groups']);
  const batch = useBatch(['admin-targets', 'admin-groups']);

  function clearSelection() { setSelected(new Set()); }

  function setFilter(key, value) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });
    clearSelection();
  }

  function toggleStatus(s) {
    const next = new Set(statusFilter);
    if (next.has(s)) next.delete(s); else next.add(s);
    setFilter('status', [...next].join(','));
  }

  async function toggleEnabled(t) {
    try {
      await toggleMut.mutateAsync({ url: `/api/admin/targets/${t.id}/enabled`, method: 'PATCH', body: { enabled: t.enabled ? 0 : 1 } });
    } catch (err) { toast(err.message, 'error'); }
  }

  async function deleteTarget(t) {
    if (!(await ask({ title: `Delete "${t.name}"?`, message: 'The target and ALL of its probe history will be permanently deleted. To just stop probing it, disable it instead.', confirmLabel: 'Delete target', danger: true }))) return;
    try {
      await deleteMut.mutateAsync({ url: `/api/admin/targets/${t.id}`, method: 'DELETE' });
      toast('Target deleted');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function deleteSelected() {
    const ids = selectedIds;
    if (!(await ask({ title: `Delete ${ids.length} target${ids.length !== 1 ? 's' : ''}?`, message: 'They and ALL of their probe history will be permanently deleted.', confirmLabel: `Delete ${ids.length}`, danger: true }))) return;
    const count = ids.length;
    try {
      await batch.run(ids.map((id) => ({ url: `/api/admin/targets/${id}`, method: 'DELETE' })));
      clearSelection();
      toast(`Deleted ${count} target${count !== 1 ? 's' : ''}`);
    } catch (err) { toast(err.message, 'error'); }
  }

  async function runTraceroute(t) {
    setRunningTrace((prev) => new Set([...prev, t.id]));
    try {
      await apiFetch(`/api/admin/targets/${t.id}/traceroute/run`, { method: 'POST' });
      toast(`Traceroute complete for ${t.name}`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setRunningTrace((prev) => { const next = new Set(prev); next.delete(t.id); return next; });
    }
  }

  async function setEnabledSelected(enabled) {
    const ids = selectedIds;
    try {
      await batch.run(ids.map((id) => ({ url: `/api/admin/targets/${id}/enabled`, method: 'PATCH', body: { enabled } })));
      clearSelection();
      toast(`${enabled ? 'Enabled' : 'Disabled'} ${ids.length} target${ids.length !== 1 ? 's' : ''}`);
    } catch (err) { toast(err.message, 'error'); }
  }

  if (targets.isLoading || groups.isLoading || settings.isLoading) return <div className="spinner" />;

  const q = search.trim().toLowerCase();
  const displayed = targets.data
    ?.filter((t) => !filterGroup || t.group_id === Number(filterGroup))
    ?.filter((t) => statusFilter.size === 0 || statusFilter.has(filterStatus(t)))
    ?.filter((t) => !q || t.name.toLowerCase().includes(q) || t.host.toLowerCase().includes(q));

  const displayedIds = new Set(displayed?.map((t) => t.id) || []);
  const allSelected = (displayed?.length ?? 0) > 0 && displayed.every((t) => selected.has(t.id));
  const someSelected = !allSelected && displayed?.some((t) => selected.has(t.id));
  // Bulk actions apply to what is ticked AND on screen. A ticked row can leave the list by itself when its
  // status changes under a status filter; "Delete 2" must never delete a third target nobody can see.
  const selectedIds = [...selected].filter((id) => displayedIds.has(id));
  const selectedVisible = selectedIds.length;

  function toggleAll() {
    if (allSelected) {
      setSelected((prev) => { const next = new Set(prev); displayedIds.forEach((id) => next.delete(id)); return next; });
    } else {
      setSelected((prev) => new Set([...prev, ...displayedIds]));
    }
  }

  function toggleSelect(id) {
    setSelected((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }

  const filtersActive = filterGroup || statusFilter.size > 0 || q;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Targets</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {selectedVisible > 0 && (<>
            <button className="btn-ghost" disabled={batch.isPending} onClick={() => setEnabledSelected(1)}>Enable {selectedVisible}</button>
            <button className="btn-ghost" disabled={batch.isPending} onClick={() => setEnabledSelected(0)}>Disable {selectedVisible}</button>
            <button className="btn-danger" disabled={batch.isPending} onClick={deleteSelected}>Delete {selectedVisible}</button>
          </>)}
          <button className="btn-ghost" onClick={() => setBulkAdding(true)}>Bulk Add</button>
          <button onClick={() => setAdding(true)}>+ New Target</button>
        </div>
      </div>

      <LoadError query={targets} what="targets" />
      <LoadError query={groups} what="groups" />

      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <input
          type="search"
          aria-label="Search targets"
          placeholder="Search name or host…"
          value={search}
          onChange={(e) => setFilter('q', e.target.value)}
          className="filter-search"
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Group:</span>
          <select
            aria-label="Filter by group"
            value={filterGroup}
            onChange={(e) => setFilter('group', e.target.value)}
            style={{ width: 'auto', minWidth: 160 }}
          >
            <option value="">All groups</option>
            {groups.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Status:</span>
          {ALL_STATUSES.map((s) => (
            <button
              key={s}
              aria-pressed={statusFilter.has(s)}
              onClick={() => toggleStatus(s)}
              className={`btn-ghost btn-sm filter-btn${statusFilter.has(s) ? ` on ${STATUS_CLASS[s] || 'badge-unknown'}` : ''}`}
            >
              {s}
            </button>
          ))}
        </div>

        {filtersActive && (
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{displayed?.length} target{displayed?.length !== 1 ? 's' : ''}{' · '}
            <button className="btn-link" onClick={() => { setParams({}, { replace: true }); clearSelection(); }}>Clear filters</button>
          </span>
        )}
      </div>

      <div className="card table-wrap">
        <table className="stack">
          <thead>
            <tr>
              <th className="pick">
                <label>
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allSelected}
                    ref={(el) => { if (el) el.indeterminate = someSelected; }}
                    onChange={toggleAll}
                  />
                  <span>Select all</span>
                </label>
              </th>
              <th>Target</th>
              <th>Group</th>
              <th>Probe</th>
              <th>Status</th>
              <th>Enabled</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {displayed?.map((t) => (
              <tr key={t.id} style={{ background: selected.has(t.id) ? 'rgba(123,97,255,0.06)' : undefined }}>
                <td className="pick">
                  <label><input type="checkbox" aria-label={`Select ${t.name}`} checked={selected.has(t.id)} onChange={() => toggleSelect(t.id)} /></label>
                </td>
                <td className="cell-name">{t.name}{(!t.is_public || !t.group_is_public) && <span className="badge badge-unknown" style={{ marginLeft: 8 }} title={!t.group_is_public ? 'Its group is private' : 'Hidden from the public dashboard'}>private</span>}<div className="cell-sub mono">{t.host}</div></td>
                <td className="muted" data-label="Group">{t.group_name}</td>
                <td className="nowrap" data-label="Probe">{t.probe_type.toUpperCase()} <span className="muted">every {t.interval_seconds}s</span></td>
                <td data-label="Status">
                  <span className={`badge ${STATUS_CLASS[t.status] || 'badge-unknown'}`}>{t.status}</span>
                  {t.in_maintenance && <span className="badge badge-maint" style={{ marginLeft: 6 }}>maintenance</span>}
                  {t.incident_acknowledged && <span className="badge badge-ack" style={{ marginLeft: 6 }}>ack</span>}
                </td>
                <td data-label="Enabled"><Toggle label={`Enable ${t.name}`} checked={!!t.enabled} onChange={() => toggleEnabled(t)} /></td>
                <td>
                  <div className="row-actions">
                    <button className="btn-ghost btn-sm" onClick={() => setEditing(t)}>Edit</button>
                    <button
                      className="btn-ghost btn-sm"
                      onClick={() => runTraceroute(t)}
                      disabled={runningTrace.has(t.id)}
                      title="Run traceroute now"
                    >{runningTrace.has(t.id) ? 'Tracing…' : 'Trace'}</button>
                    <button className="btn-danger btn-sm" onClick={() => deleteTarget(t)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {displayed?.length === 0 && (
              <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 24 }}>{filtersActive ? 'No targets match.' : 'No targets yet.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {(adding || editing) && (
        <TargetModal
          target={editing}
          groups={groups.data || []}
          defaults={settings.data}
          onSave={() => { setAdding(false); setEditing(null); toast('Saved'); }}
          onClose={() => { setAdding(false); setEditing(null); }}
        />
      )}

      {bulkAdding && (
        <BulkModal
          groups={groups.data || []}
          defaults={settings.data}
          onSave={(count) => { setBulkAdding(false); toast(`Added ${count} target${count !== 1 ? 's' : ''}`); }}
          onClose={() => setBulkAdding(false)}
        />
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
