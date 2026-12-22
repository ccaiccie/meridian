// Shown when a query failed. Without this a failed request looks exactly like an empty list, and on
// a monitoring tool "couldn't load" must never read as "nothing is wrong".
export default function LoadError({ query, what }) {
  if (!query.isError) return null;
  const stale = query.data !== undefined;
  return (
    <div className="error-msg load-error" role="alert">
      <span>{stale ? `Couldn't refresh ${what} — showing what was loaded last.` : `Couldn't load ${what}: ${query.error.message}`}</span>
      <button type="button" className="btn-ghost btn-sm" disabled={query.isFetching} onClick={() => query.refetch()}>{query.isFetching ? 'Retrying…' : 'Try again'}</button>
    </div>
  );
}
