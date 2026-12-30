import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyDetail = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed?.error) {
        friendlyDetail = `${parsed.error}${parsed.path ? ` (${parsed.operationType ?? 'op'}: ${parsed.path})` : ''}`;
      }
    } catch {
      // plain error message
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F5] p-6 text-[#111815] dark:bg-[#111312] dark:text-[#F1F3F2]">
        <div className="w-full max-w-md rounded-xl border border-[#DCE2DE] bg-white p-6 shadow-lg dark:border-[#2E3531] dark:bg-[#181C1A]">
          <h2 className="font-editorial text-xl font-bold text-[#B91C1C] dark:text-[#F87171]">
            একটি ত্রুটি ঘটেছে / Something went wrong
          </h2>
          <p className="mt-2 text-sm text-[#525D57] dark:text-[#9CA6A0]">
            ডেটাবেস বা ইন্টারফেস লোড করার সময় সমস্যা হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন।
          </p>
          <p className="mt-3 rounded-lg bg-[#F4F6F4] p-2.5 font-mono text-xs break-words text-[#3B4540] dark:bg-[#111413] dark:text-[#C5CDC8]">
            {friendlyDetail}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 h-10 w-full cursor-pointer rounded-lg bg-[#183D34] text-sm font-semibold text-white hover:bg-[#123029] dark:bg-[#10B981] dark:text-[#0B1411]"
          >
            রিলোড করুন / Reload
          </button>
        </div>
      </div>
    );
  }
}
