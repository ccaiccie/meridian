import { Component } from 'react';

// Without a boundary one rendering error blanks the whole site, navigation included.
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
      <div className="error-state" role="alert">
        <p style={{ marginBottom: 12 }}>This page couldn't be displayed.</p>
        <button className="chip-btn" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
