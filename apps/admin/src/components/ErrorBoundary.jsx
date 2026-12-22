import { Component } from 'react';

// Without a boundary one rendering error blanks the whole panel, navigation included.
// Changing `resetKey` (the current page) clears the error.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" role="alert">
        <h2 className="card-title">Something went wrong on this page</h2>
        <p className="muted" style={{ marginBottom: 14 }}>Monitoring and alerts are not affected. If Meridian was just upgraded, reloading fixes it.</p>
        <button onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
