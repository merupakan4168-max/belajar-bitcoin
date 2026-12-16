import { Component, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  label?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Batas aman untuk area lazy-loaded (modul & sandbox).
 * Bila chunk gagal dimuat (mis. jaringan putus saat membuka modul),
 * pengguna melihat pesan yang jelas dan tombol muat ulang,
 * bukan halaman kosong.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary menangkap error pada area lazy:', error);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <section
        role="alert"
        aria-label="Modul gagal dimuat"
        className="mx-auto w-full max-w-6xl min-w-0 px-4 py-10 sm:px-6"
      >
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 dark:border-red-800/70 dark:bg-red-950/30 sm:p-6">
          <div className="flex min-w-0 items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-300"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-red-900 dark:text-red-100">
                {this.props.label ?? 'Bagian ini'} tidak dapat dimuat
              </h2>
              <p className="mt-1.5 break-words text-sm leading-relaxed text-red-800 dark:text-red-200">
                Komponen gagal dimuat — biasanya karena koneksi terputus saat chunk modul
                diunduh. Progres tersimpan di browser tidak terhapus. Silakan muat ulang
                halaman untuk mencoba lagi.
              </p>
              <button
                type="button"
                onClick={this.handleReload}
                className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
              >
                <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                Muat ulang halaman
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }
}
