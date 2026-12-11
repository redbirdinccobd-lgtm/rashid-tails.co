import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected application error",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Application ErrorBoundary caught:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      let friendlyHint = "অনুগ্রহ করে পেজটি রিলোড করে আবার চেষ্টা করুন।";
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.operationType && parsed?.error) {
          friendlyHint = `Cloud permission check (${parsed.operationType}): ${parsed.error}`;
        }
      } catch {
        // Non-JSON error message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#091120] text-[#F5F0E9] p-6">
          <div className="max-w-md w-full bg-[#101C33] border border-[#C49336]/40 rounded-xl p-6 space-y-4 text-center shadow-2xl">
            <h2 className="text-xl font-bold text-[#D9B66F]">
              কিছু একটা সমস্যা হয়েছে
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {friendlyHint}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[#C49336] text-[#090E1A] text-xs font-bold rounded-lg hover:bg-[#D9B66F]"
              >
                রিলোড করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: "" });
                  window.history.pushState({}, "", "/");
                  window.location.reload();
                }}
                className="px-4 py-2 bg-white/10 text-white text-xs font-medium rounded-lg hover:bg-white/20"
              >
                হোমে ফিরুন
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
