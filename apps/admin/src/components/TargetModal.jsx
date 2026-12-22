import { useState } from 'react';
import { lastGroup, rememberGroup } from '../lib';
import { useMutate } from '../hooks/useApi';
import Toggle from './Toggle';
import { PROBE_TYPES } from '../lib';
import Field from './Field';
import Modal from './Modal';

function makeEmpty(groups, defaults) {
  return {
    name: '',
    group_id: lastGroup(groups),
    host: '',
    probe_type: 'icmp',
    interval_seconds: defaults?.default_probe_interval ?? 60,
    packet_count: defaults?.default_packet_count ?? 10,
    enabled: 1,
    notes: '',
    is_public: 1,
  };
}

export default function TargetModal({ target, groups, defaults, onSave, onClose }) {
  const [form, setForm] = useState(() => target || makeEmpty(groups, defaults));
  const [error, setError] = useState('');
  const mut = useMutate(['admin-targets', 'admin-groups']);
  const type = PROBE_TYPES.find((t) => t.value === form.probe_type) || PROBE_TYPES[0];

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
    if (k === 'group_id') rememberGroup(v);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    const body = {
      group_id: Number(form.group_id),
      name: form.name,
      host: form.host,
      probe_type: form.probe_type,
      interval_seconds: Number(form.interval_seconds),
      packet_count: Number(form.packet_count),
      enabled: form.enabled ? 1 : 0,
      notes: form.notes || null,
      is_public: form.is_public ? 1 : 0,
    };
    try {
      if (target) await mut.mutateAsync({ url: `/api/admin/targets/${target.id}`, method: 'PUT', body });
      else await mut.mutateAsync({ url: '/api/admin/targets', method: 'POST', body });
      onSave();
    } catch (err) {
      setError(err.message);
    }
  }

  const usesCount = form.probe_type === 'icmp' || form.probe_type === 'icmp6' || form.probe_type === 'tcp';

  return (
    <Modal title={target ? 'Edit target' : 'New target'} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <div className="error-msg" role="alert">{error}</div>}
        <Field label="Name"><input autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} required maxLength={100} /></Field>
        <Field label="Group">
          <select value={form.group_id} onChange={(e) => set('group_id', e.target.value)} required>
            <option value="">— select group —</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Probe type">
          <select value={form.probe_type} onChange={(e) => set('probe_type', e.target.value)}>
            {PROBE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </Field>
        <Field label={<>{form.probe_type === 'http' ? 'URL' : form.probe_type === 'tcp' ? 'Host and port' : 'Host / IP'}</>}>
          <input className="mono" value={form.host} onChange={(e) => set('host', e.target.value)} placeholder={type.example} required maxLength={255} />
          <div className="muted help">{type.hint}</div>
        </Field>
        <div className="grid-2">
          <Field label="Interval (seconds)"><input type="number" min={5} max={3600} value={form.interval_seconds} onChange={(e) => set('interval_seconds', e.target.value)} /></Field>
          {usesCount && (
            <Field label={<>{form.probe_type === 'tcp' ? 'Connection attempts' : 'Packets per probe'}</>}>
              <input type="number" min={1} max={100} value={form.packet_count} onChange={(e) => set('packet_count', e.target.value)} />
            </Field>
          )}
        </div>
        <Field label="Notes">
          <textarea value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} placeholder="Optional — shown on the public dashboard" rows={2} style={{ resize: 'vertical' }} maxLength={500} />
        </Field>
        <Toggle checked={!!form.enabled} onChange={(v) => set('enabled', v ? 1 : 0)}>Enabled</Toggle>
        <Toggle checked={!!form.is_public} onChange={(v) => set('is_public', v ? 1 : 0)}>Show on the public dashboard</Toggle>
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
