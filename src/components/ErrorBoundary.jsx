import React from 'react';
import { AlertTriangle, Home, RefreshCw, RotateCcw, X } from 'lucide-react';

function haveResetKeysChanged(prevKeys, nextKeys) {
  if (!Array.isArray(prevKeys) && !Array.isArray(nextKeys)) return false;
  if (!Array.isArray(prevKeys) || !Array.isArray(nextKeys)) return true;
  if (prevKeys.length !== nextKeys.length) return true;
  for (let i = 0; i < prevKeys.length; i += 1) {
    if (!Object.is(prevKeys[i], nextKeys[i])) return true;
  }
  return false;
}

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo);
    this.setState({ errorInfo });
  }

  componentDidUpdate(prevProps) {
    if (!this.state.hasError) return;
    const resetKeyChanged = !Object.is(this.props.resetKey, prevProps.resetKey);
    const resetKeysChanged = haveResetKeysChanged(
      prevProps.resetKeys,
      this.props.resetKeys
    );
    if (resetKeyChanged || resetKeysChanged) {
      this.resetErrorBoundary();
    }
  }

  resetErrorBoundary = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleRetry = () => {
    this.resetErrorBoundary();
    if (typeof this.props.onRetry === 'function') {
      this.props.onRetry();
    }
  };

  handleCloseModal = () => {
    this.resetErrorBoundary();
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
    if (typeof this.props.onClose === 'function') {
      this.props.onClose();
    }
  };

  handleGoHome = () => {
    this.resetErrorBoundary();
    window.location.assign('/');
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const {
      variant = 'fullscreen',
      isOpen,
      title: customTitle,
      description: customDescription,
    } = this.props;

    if (variant === 'modal' && isOpen === false) {
      return null;
    }

    const { error, errorInfo } = this.state;
    const errorTitle = error?.name ? `${error.name}: ` : '';
    const errorMessage = error?.message || 'Erro desconhecido de renderização.';
    const componentStack = errorInfo?.componentStack
      ? String(errorInfo.componentStack).trim()
      : '';

    const isModal = variant === 'modal';
    const isRoute = variant === 'route';

    const defaultTitle = isModal
      ? 'Não foi possível exibir este painel'
      : 'Algo deu errado ao carregar esta tela';
    const defaultDescription = isModal
      ? 'Ocorreu um erro inesperado ao renderizar este conteúdo. Tente novamente ou feche o painel para continuar.'
      : 'Ocorreu um erro inesperado ao renderizar esta página. Você pode tentar novamente, voltar ao Dashboard ou recarregar o aplicativo.';

    const title = customTitle || defaultTitle;
    const description = customDescription || defaultDescription;

    const containerClass = isModal
      ? 'fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6'
      : isRoute
      ? 'w-full py-10 px-4 flex items-center justify-center'
      : 'min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center p-4 sm:p-6';

    const cardClass = isModal
      ? 'w-full max-w-md bg-[#141417] border border-[#27272A] rounded-2xl p-6 shadow-2xl space-y-4 text-[#F4F4F5]'
      : 'w-full max-w-lg bg-[#141417] border border-[#27272A] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5 text-[#F4F4F5]';

    return (
      <div
        className={containerClass}
        role={isModal ? 'dialog' : 'alert'}
        aria-modal={isModal ? 'true' : undefined}
        onClick={isModal ? (e) => e.stopPropagation() : undefined}
      >
        <div className={cardClass}>
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-red-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-[#FAFAFA] tracking-tight">
                {title}
              </h1>
              <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                {description}
              </p>
            </div>
            {isModal && (
              <button
                type="button"
                onClick={this.handleCloseModal}
                aria-label="Fechar painel"
                className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <details className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-[#A1A1AA]">
            <summary className="cursor-pointer font-medium text-[#F4F4F5] select-none">
              Detalhes técnicos
            </summary>
            <div className="mt-2.5 pt-2.5 border-t border-[#27272A] space-y-2 font-mono text-[11px] overflow-auto max-h-40">
              <p className="text-red-400 break-words">
                {errorTitle}
                {errorMessage}
              </p>
              {componentStack && (
                <pre className="whitespace-pre-wrap text-[#71717A] leading-relaxed">
                  {componentStack}
                </pre>
              )}
            </div>
          </details>

          <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#09090B] hover:bg-[#1C1C21] border border-[#27272A] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Tentar novamente</span>
            </button>

            {isModal ? (
              <button
                type="button"
                onClick={this.handleCloseModal}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-xs font-semibold text-[#09090B] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Fechar</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#09090B] hover:bg-[#1C1C21] border border-[#27272A] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <span>Recarregar página</span>
                </button>

                <button
                  type="button"
                  onClick={this.handleGoHome}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-xs font-semibold text-[#09090B] transition-colors cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Voltar para o Dashboard</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }
}
