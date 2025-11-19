import React, { Component, ErrorInfo, ReactNode } from 'react';
import { logError } from '@/lib/errorLogger';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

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
    console.error('Uncaught error:', error, errorInfo);
    logError(error, {
      error_stack: errorInfo.componentStack || error.stack
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: undefined });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
          <div className="max-w-md w-full text-center space-y-6">
            <div className="flex justify-center">
              <AlertTriangle className="h-16 w-16 text-destructive" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-foreground">
                Đã xảy ra lỗi
              </h1>
              <p className="text-muted-foreground">
                Ứng dụng đã gặp lỗi không mong muốn. Lỗi đã được ghi nhận và chúng tôi sẽ khắc phục sớm nhất.
              </p>
              {this.state.error && (
                <p className="text-sm text-muted-foreground font-mono bg-muted p-3 rounded-md mt-4">
                  {this.state.error.message}
                </p>
              )}
            </div>
            <Button onClick={this.handleReset} size="lg">
              Về trang chủ
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
