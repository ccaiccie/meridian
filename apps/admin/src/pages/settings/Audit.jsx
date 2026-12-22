import LoadError from '../../components/LoadError';
import { useAudit } from '../../hooks/useApi';
import { fmtDateTime, fmtExact } from '../../lib';

const LABELS = {
  login: 'Signed in', login_failed: 'Failed sign-in', login_2fa_failed: 'Failed 2FA code', logout: 'Signed out',
  password_changed: 'Changed own password', password_change_failed: 'Wrong current password',
  '2fa_enabled': 'Turned on 2FA', '2fa_disabled': 'Turned off 2FA', '2fa_recovery_codes_regenerated': 'New recovery codes',
  recovery_code_used: 'Used a recovery code', user_created: 'Created user', user_deleted: 'Deleted user',
  user_password_reset: 'Reset a user\'s password', user_2fa_reset: 'Reset a user\'s 2FA',
  confirm_password_failed: 'Wrong password when confirming a change',
  // Everything else is recorded as "METHOD /route"
  'POST /targets': 'Added a target', 'PUT /targets/:id': 'Edited a target', 'DELETE /targets/:id': 'Deleted a target',
  'PATCH /targets/:id/enabled': 'Enabled or disabled a target', 'POST /targets/bulk': 'Added targets in bulk',
  'POST /targets/bulk-interval': 'Changed probe intervals in bulk', 'POST /targets/:id/traceroute/run': 'Ran a traceroute',
  'POST /groups': 'Added a group', 'PUT /groups/:id': 'Edited a group', 'DELETE /groups/:id': 'Deleted a group',
  'PATCH /groups/:id/enabled': 'Enabled or disabled a group', 'PUT /groups/:id/order': 'Reordered groups',
  'POST /maintenance': 'Scheduled maintenance', 'PUT /maintenance/:id': 'Edited maintenance', 'DELETE /maintenance/:id': 'Ended or deleted maintenance',
  'POST /incidents/:id/ack': 'Acknowledged an incident', 'DELETE /incidents/:id/ack': 'Removed an acknowledgement',
  'POST /notifications': 'Added an alert channel', 'PUT /notifications/:id': 'Edited an alert channel', 'DELETE /notifications/:id': 'Deleted an alert channel',
  'PATCH /notifications/:id/enabled': 'Enabled or disabled an alert channel',
  'POST /notifications/test-channel': 'Tested an alert channel', 'POST /notifications/:id/test': 'Tested an alert channel',
  'PUT /settings': 'Changed settings', 'POST /traceroute/backfill': 'Re-ran the route lookup',
  'POST /config/import': 'Imported a config', 'POST /backups': 'Made a backup',
};
const BAD = new Set(['login_failed', 'login_2fa_failed', 'password_change_failed', 'confirm_password_failed']);

export default function Audit() {
  const audit = useAudit(200);
  if (audit.isLoading) return <div className="spinner" />;
  return (
    <div className="card">
      <h2 className="card-title">Audit log</h2>
      <p className="muted help" style={{ marginBottom: 12 }}>Who did what, and from where. Request contents (passwords, webhook URLs) are never recorded. Kept for a year.</p>
      <LoadError query={audit} what="the audit log" />
      <div className="table-wrap">
        <table className="stack">
          <thead><tr><th>When</th><th>User</th><th>Action</th><th>Details</th><th>IP</th></tr></thead>
          <tbody>
            {audit.data?.map((e) => (
              <tr key={e.id}>
                <td className="muted nowrap" style={{ fontSize: 12 }} title={fmtExact(e.at)}>{fmtDateTime(e.at)}</td>
                <td data-label="User">{e.username || <span className="muted">—</span>}</td>
                <td data-label="Action" title={e.action} style={{ color: BAD.has(e.action) ? 'var(--danger)' : undefined }}>{LABELS[e.action] || <code className="mono" style={{ fontSize: 12 }}>{e.action}</code>}</td>
                <td className="mono muted ellipsis" data-label="Details" title={e.detail || undefined} style={{ fontSize: 11, maxWidth: 260 }}>{e.detail || ''}</td>
                <td className="mono muted" data-label="IP" style={{ fontSize: 11 }}>{e.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
