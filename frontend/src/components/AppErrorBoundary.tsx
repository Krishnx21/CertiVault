import { Component, type ErrorInfo, type ReactNode } from "react";

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Keep private document data out of error reporting.
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-recovery" role="alert">
        <h1>Something went wrong</h1>
        <p>Your workspace could not be displayed. Reload to try again.</p>
        <button className="button primary" onClick={() => window.location.reload()}>Reload workspace</button>
      </main>
    );
  }
}
