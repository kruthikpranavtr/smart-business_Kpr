// One broken page must not take the whole app down
import React from 'react';
import Button from './Button';

export default class ErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous) {
    if (this.state.failed && previous.page !== this.props.page) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="max-w-md mx-auto mt-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">This page could not open</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Your records are safe. Try another page from the menu, or load the app again.</p>
        <Button variant="primary" size="sm" onClick={() => window.location.reload()}>Load again</Button>
      </div>
    );
  }
}
