import { Megaphone } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CommandSearch } from './components/shell/CommandSearch';
import { Navbar } from './components/shell/Navbar';
import { SiteFooter } from './components/shell/SiteFooter';
import { ToolStatusScreen } from './components/ui/ToolStatusScreen';
import { usePinnedTools } from './hooks/usePinnedTools';
import { useRemoteConfig } from './hooks/useRemoteConfig';
import { useTheme } from './hooks/useTheme';
import AboutPage from './pages/AboutPage';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import ToolHostPage from './pages/ToolHostPage';

const StandaloneQrPage = lazy(() => import('./pages/StandaloneQrPage'));
const DriveGalleryPage = lazy(() => import('./features/drive-gallery/DriveGalleryPage'));
const DriveGalleryUpdatePage = lazy(
  () => import('./features/drive-gallery-update/DriveGalleryUpdatePage'),
);
const PricingBoardPreview = lazy(() => import('./features/pricing/PricingBoard'));
const ShortAlbumPage = lazy(
  () => import('./features/drive-gallery-update/ShortAlbumPage'),
);
const AdminPage = lazy(() => import('./features/admin/AdminPage'));

function AppRoutes() {
  const location = useLocation();
  const { theme, setTheme } = useTheme();
  const { isPinned, togglePin, markVisited } = usePinnedTools();
  const { allTools, siteConfig } = useRemoteConfig();
  const [searchOpen, setSearchOpen] = useState(false);

  // Khi truy cập /tao-ma-vietqr?bank=...&account=... -> chỉ hiển thị duy nhất ảnh QR, không có giao diện web
  const params = new URLSearchParams(location.search);
  const isStandaloneQr =
    location.pathname === '/tao-ma-vietqr' &&
    Boolean(params.get('bank')) &&
    Boolean(params.get('account') || params.get('acc'));

  const normalizedPath = location.pathname.replace(/\/+$/, '').toLowerCase();
  const isStandaloneGallery =
    normalizedPath === '/drive-gallery' && Boolean(params.get('id')) && params.get('clean') === '1';
  const isStandaloneGalleryUpdate =
    normalizedPath === '/drive-gallery-update' &&
    Boolean(params.get('id')) &&
    params.get('clean') === '1';
  const isShortAlbumRoute = /^\/album\/[^/]+$/i.test(normalizedPath);

  const isAdminRoute =
    normalizedPath === siteConfig.adminPath.replace(/\/+$/, '').toLowerCase();

  useEffect(() => {
    if (
      isStandaloneQr ||
      isStandaloneGallery ||
      isStandaloneGalleryUpdate ||
      isShortAlbumRoute ||
      isAdminRoute
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        const hasOtherModal = Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
        e.preventDefault();
        setSearchOpen((o) => {
          if (!o && hasOtherModal) return o;
          return !o;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isStandaloneQr,
    isStandaloneGallery,
    isStandaloneGalleryUpdate,
    isShortAlbumRoute,
    isAdminRoute,
  ]);

  if (isStandaloneQr) {
    return (
      <Suspense fallback={null}>
        <StandaloneQrPage />
      </Suspense>
    );
  }

  if (isShortAlbumRoute) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-sm font-medium text-slate-400">
            Đang mở album ảnh...
          </div>
        }
      >
        <ShortAlbumPage />
      </Suspense>
    );
  }

  if (isStandaloneGallery || isStandaloneGalleryUpdate) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-sm font-medium text-slate-400">
            Đang tải album ảnh...
          </div>
        }
      >
        {isStandaloneGalleryUpdate ? <DriveGalleryUpdatePage standalone /> : <DriveGalleryPage standalone />}
      </Suspense>
    );
  }

  // Trang Quản trị Khách hàng (Admin CRM) — hoàn toàn ẩn khỏi Navbar, Footer và Ctrl+K
  if (isAdminRoute) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-sm font-medium text-slate-400">
            Đang tải trang quản trị...
          </div>
        }
      >
        <AdminPage />
      </Suspense>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {siteConfig.topBannerText && (
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 px-4 py-2 text-center text-xs font-semibold text-white">
          <span className="inline-flex items-center justify-center gap-1.5">
            <Megaphone className="h-3.5 w-3.5 shrink-0" />
            <span>{siteConfig.topBannerText}</span>
          </span>
        </div>
      )}

      <Navbar theme={theme} onSelectTheme={setTheme} onOpenSearch={() => setSearchOpen(true)} />

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 sm:px-6">
        <Routes>
          <Route path="/" element={<HomePage isPinned={isPinned} onTogglePin={togglePin} />} />
          {allTools.map((tool) => {
            const element =
              tool.status === 'hidden' ? (
                <NotFoundPage />
              ) : tool.status === 'maintenance' || tool.status === 'coming_soon' ? (
                <ToolStatusScreen tool={tool} />
              ) : (
                <ToolHostPage
                  tool={tool}
                  pinned={isPinned(tool.slug)}
                  onTogglePin={togglePin}
                  onVisited={markVisited}
                />
              );

            if (tool.slug === 'bang-gia') {
              return (
                <Route key={tool.slug} path={`/${tool.slug}`}>
                  <Route index element={element} />
                  <Route path=":productSlug" element={element} />
                </Route>
              );
            }

            return <Route key={tool.slug} path={`/${tool.slug}`} element={element} />;
          })}
          <Route
            path="/drive-gallery-update"
            element={
              <Suspense
                fallback={
                  <div className="grid min-h-[360px] place-items-center text-sm font-medium text-slate-400">
                    Đang tải bản duyệt trước...
                  </div>
                }
              >
                <DriveGalleryUpdatePage />
              </Suspense>
            }
          />
          <Route
            path="/bang-gia-update"
            element={
              <Suspense
                fallback={
                  <div className="grid min-h-[360px] place-items-center text-sm font-medium text-slate-400">
                    Đang tải bản duyệt trước...
                  </div>
                }
              >
                <PricingBoardPreview isPreview />
              </Suspense>
            }
          />
          <Route
            path="/bang-gia-update/:productSlug"
            element={
              <Suspense
                fallback={
                  <div className="grid min-h-[360px] place-items-center text-sm font-medium text-slate-400">
                    Đang tải bản duyệt trước...
                  </div>
                }
              >
                <PricingBoardPreview isPreview />
              </Suspense>
            }
          />
          <Route path="/gioi-thieu" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <SiteFooter />
      <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
