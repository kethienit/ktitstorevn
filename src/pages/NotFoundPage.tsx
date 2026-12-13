import { Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/ui/SeoHead';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center text-center">
      <SeoHead title="Không tìm thấy trang (404)" />
      <div className="num text-6xl font-extrabold text-blue-600 dark:text-blue-400">404</div>
      <h1 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">Trang này không tồn tại</h1>
      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
        Đường dẫn bạn truy cập có thể đã thay đổi hoặc chưa được phát hành trên KTIT Store.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
      >
        <Home className="h-4 w-4" /> Về Trang chủ KTIT Store
      </Link>
    </div>
  );
}
