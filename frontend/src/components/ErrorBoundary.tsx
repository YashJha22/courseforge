import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('CourseForge React ErrorBoundary caught render error:', error, errorInfo);
  }

  public handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F6F2EA] text-[#1B1A17] px-6 py-12 text-center font-sans select-none">
          <div className="max-w-md space-y-4">
            <h1 className="font-serif italic text-3xl text-[#1B1A17]">Something went wrong.</h1>
            <p className="text-sm text-[#6B655B] leading-relaxed">
              An unexpected render error occurred. Please reload to restore your learning session.
            </p>
            <div className="pt-2">
              <button
                onClick={this.handleReload}
                className="inline-block bg-[#1B1A17] hover:bg-[#7A2E2A] text-[#F6F2EA] text-xs font-medium tracking-wider uppercase px-6 py-3 transition-colors rounded-none cursor-pointer"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
