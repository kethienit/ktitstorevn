import { AlertTriangle, Eye, EyeOff, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ThemeToggle } from '../../../components/ui/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';

interface Props {
  defaultUsername: string;
  hasApiUrl: boolean;
  loading: boolean;
  error: string | null;
  onSubmit: (username: string, password: string) => void;
}

export function LoginForm({ defaultUsername, hasApiUrl, loading, error, onSubmit }: Props) {
  const { theme, setTheme } = useTheme();
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (loading || !username.trim() || !password) return;
    onSubmit(username.trim(), password);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="fixed right-4 top-4">
        <ThemeToggle theme={theme} onSelectTheme={setTheme} isAdminMode />
      </div>

      <div className="cyber-pricing-card w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col items-center text-center">
          <span className="ktit-admin-badge grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-600/25">
            <ShieldCheck className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
            KTIT Store · Admin CRM
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Quản lý khách hàng gia hạn &amp; doanh thu bảo mật
          </p>
        </div>

        {!hasApiUrl && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <span>
              Chưa có <strong>admin_api_url</strong> trên tab <strong>Config</strong> của Google
              Sheet. Hãy triển khai file <code>apps-script/Code.gs</code> rồi dán URL Web App vào ô{' '}
              <code>Config!B13</code> để bắt đầu đăng nhập.
            </span>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-user"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tài khoản quản trị
            </label>
            <input
              id="admin-user"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-cyan-400"
              placeholder="admin"
              required
            />
          </div>

          <div>
            <label
              htmlFor="admin-pass"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-pass"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-cyan-400"
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !hasApiUrl}
            className="ktit-admin-primary-btn flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:from-blue-500 hover:to-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'Đang xác thực...' : 'Đăng nhập Quản trị'}
          </button>
        </form>
      </div>
    </div>
  );
}
