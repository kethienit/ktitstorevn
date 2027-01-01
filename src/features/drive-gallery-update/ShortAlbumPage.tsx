import { Images } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SITE_CONFIG } from '../../data/siteConfig';
import { useNoIndex } from '../../hooks/useNoIndex';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import DriveGalleryUpdatePage from './DriveGalleryUpdatePage';
import {
  resolveShortAlbumLink,
  type AlbumShortLinkRecord,
} from './lib/albumShortLinks';

export default function ShortAlbumPage() {
  useNoIndex(true);
  const location = useLocation();
  const { siteConfig, source: configSource, syncing: configSyncing, error: configError } =
    useRemoteConfig();

  const slug = location.pathname
    .replace(/^\/album\//i, '')
    .replace(/\/+$/, '')
    .trim();

  const [record, setRecord] = useState<AlbumShortLinkRecord | null>(null);
  const [resolving, setResolving] = useState(true);

  // Chờ lượt đồng bộ Remote Config đầu tiên (nếu chưa có cache & chưa báo lỗi) để nhận adminApiUrl = 'server-proxy'
  // tránh gọi thừa gviz/tq hoặc gọi đúp getAlbumLink; khi fetch lỗi (configError != null) sẽ tự thoát chờ, không bao giờ kẹt loading.
  const waitingInitialConfig =
    configSource === 'fallback' && !configError && !siteConfig.adminApiUrl;

  useEffect(() => {
    if (waitingInitialConfig || (configSource === 'fallback' && configSyncing)) {
      setResolving(true);
      return;
    }

    let cancelled = false;
    setResolving(true);
    setRecord(null);

    void resolveShortAlbumLink({
      slug,
      sheetUrl: SITE_CONFIG.remoteConfigSheetUrl,
      apiUrl: siteConfig.adminApiUrl,
    }).then((found) => {
      if (cancelled) return;
      setRecord(found);
      setResolving(false);
    });

    return () => {
      cancelled = true;
    };
  }, [slug, siteConfig.adminApiUrl, waitingInitialConfig, configSource, configSyncing]);

  if (resolving) {
    return (
      <main className="grid min-h-screen place-items-center px-4 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-sky-500 dark:border-white/20 dark:border-t-cyan-400" />
          <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">
            Đang mở album ảnh...
          </p>
        </div>
      </main>
    );
  }

  if (!record) {
    return (
      <main className="grid min-h-screen place-items-center px-4 py-12">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-white/10 dark:bg-zinc-900">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-cyan-500/15 dark:text-cyan-300">
            <Images className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">
            Không tìm thấy link album này
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
            Đường dẫn <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono dark:bg-white/10">/album/{slug}</code> chưa tồn tại hoặc đã được thay đổi. Vui lòng kiểm tra lại link được gửi.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-sky-400 hover:to-cyan-400"
          >
            Về trang chủ KTIT Store
          </Link>
        </div>
      </main>
    );
  }

  return (
    <DriveGalleryUpdatePage
      standalone
      isPreview={false}
      initialAlbumOverride={record}
    />
  );
}
