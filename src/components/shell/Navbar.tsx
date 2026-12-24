import { ChevronDown, Compass, Info, Menu, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { SITE_CONFIG } from '../../data/siteConfig';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import type { ThemeMode } from '../../hooks/useTheme';
import type { ResolvedTool } from '../../lib/remoteConfig';
import {
  TOOL_CATEGORIES,
  type ToolCategory,
  type ToolCategoryId,
} from '../../registry/tools';
import { ThemeToggle } from '../ui/ThemeToggle';

interface Props {
  theme: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
  onOpenSearch: () => void;
}

interface CategoryGroup {
  category: ToolCategory;
  tools: ResolvedTool[];
}

const CLOSE_DELAY_MS = 120;

export function Navbar({ theme, onSelectTheme, onOpenSearch }: Props) {
  const location = useLocation();
  const { visibleTools } = useRemoteConfig();
  const headerRef = useRef<HTMLElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [openCategory, setOpenCategory] = useState<ToolCategoryId | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({});

  // Nguồn dữ liệu động: tự động gom nhóm trực tiếp từ TOOL_CATEGORIES và Remote Config
  const categoryGroups = useMemo<CategoryGroup[]>(() => {
    const categories = Object.values(TOOL_CATEGORIES);
    return categories
      .map((category) => ({
        category,
        tools: visibleTools.filter((t) => t.category === category.id),
      }))
      .filter((group) => group.tools.length > 0);
  }, [visibleTools]);

  // Xác định danh mục chứa công cụ đang mở
  const activeCategoryId = useMemo<ToolCategoryId | null>(() => {
    const slug = location.pathname.replace(/^\/+/, '').split('/')[0];
    if (!slug) return null;
    const found = visibleTools.find((t) => t.slug === slug);
    return found ? found.category : null;
  }, [location.pathname, visibleTools]);

  // Đóng dropdown & mobile menu khi chuyển trang
  useEffect(() => {
    setOpenCategory(null);
    setMobileOpen(false);
  }, [location.pathname]);

  // Mở sẵn accordion chứa công cụ đang active trên Mobile khi mở drawer
  useEffect(() => {
    if (mobileOpen && activeCategoryId) {
      setOpenAccordions((prev) => ({ ...prev, [activeCategoryId]: true }));
    }
  }, [mobileOpen, activeCategoryId]);

  // Đóng khi bấm Esc hoặc click ra ngoài
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenCategory(null);
        setMobileOpen(false);
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenCategory(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, []);

  // Dọn timer khi unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleCategoryEnter = (id: ToolCategoryId) => {
    cancelCloseTimer();
    setOpenCategory(id);
  };

  const handleCategoryLeave = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenCategory(null);
    }, CLOSE_DELAY_MS);
  };

  const toggleAccordion = (id: ToolCategoryId) => {
    setOpenAccordions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md transition-colors dark:border-gray-800/80 dark:bg-night/90"
    >
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Logo thương hiệu KTIT Store */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-3 focus:outline-none"
          onClick={() => {
            setOpenCategory(null);
            setMobileOpen(false);
          }}
        >
          <div className="ktit-nav-logo relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-amber-500 text-white shadow-md shadow-blue-600/20">
            <span className="text-base font-extrabold tracking-tighter">KT</span>
            <Sparkles
              className="ktit-nav-logo-star absolute -right-1 -top-1 h-3.5 w-3.5 text-amber-300"
              fill="currentColor"
            />
            {/* Mũ ông già Noel nhỏ (chỉ hiện ở Giáng Sinh Sáng / Giáng Sinh Tối qua CSS) */}
            <svg
              viewBox="0 0 32 26"
              aria-hidden="true"
              className="ktit-nav-santa-hat pointer-events-none absolute -right-2.5 -top-3 h-[18px] w-[22px] rotate-[16deg] drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.25)]"
            >
              <path d="M4 19 C6 9, 13 3, 21 4 C25 4.5, 27 8, 28.5 13 L26 14 C24.5 10.5, 23 9, 21 9.5 C16 11, 12 15, 11 19 Z" fill="#DC2626" />
              <path d="M21 4 C25 4.5, 27 8, 28.5 13 L27.3 13.4 C25.8 9.6, 24 7.6, 21.4 6.6 Z" fill="#991B1B" opacity="0.55" />
              <rect x="2" y="17.5" width="17" height="5.5" rx="2.75" fill="#FFFFFF" />
              <circle cx="28.4" cy="14.6" r="3" fill="#FFFFFF" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                {SITE_CONFIG.name}
              </span>
            </div>
            <p className="hidden whitespace-nowrap text-[11px] font-medium text-slate-500 dark:text-slate-400 xl:block">
              Kho Công Cụ &amp; Sản Phẩm Số
            </p>
          </div>
        </Link>

        {/* Menu Desktop: Hover Dropdown động theo danh mục */}
        <nav aria-label="Điều hướng danh mục" className="hidden items-center gap-1 lg:flex">
          {categoryGroups.map(({ category, tools }, groupIndex) => {
            const isOpen = openCategory === category.id;
            const isActiveGroup = activeCategoryId === category.id;
            const useTwoCols = tools.length > 8;
            const alignRight = groupIndex === categoryGroups.length - 1;

            return (
              <div
                key={category.id}
                className="relative"
                onMouseEnter={() => handleCategoryEnter(category.id)}
                onMouseLeave={handleCategoryLeave}
              >
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                  onClick={() => {
                    cancelCloseTimer();
                    setOpenCategory((prev) => (prev === category.id ? null : category.id));
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                    isOpen || isActiveGroup
                      ? 'bg-blue-50/90 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                      : 'text-slate-700 hover:bg-slate-100/80 hover:text-blue-600 dark:text-slate-200 dark:hover:bg-gray-800/80 dark:hover:text-blue-400'
                  }`}
                >
                  <span>{category.label}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-blue-600 dark:text-blue-400' : 'opacity-70'
                    }`}
                  />
                </button>

                {/* Lớp đệm trong suốt (Hover Bridge) nối liền Navbar và Dropdown Panel */}
                <div
                  role="menu"
                  aria-label={category.label}
                  className={`absolute top-full z-40 pt-2.5 transition-all duration-150 ease-out ${
                    alignRight ? 'right-0' : 'left-0'
                  } ${
                    isOpen
                      ? 'pointer-events-auto translate-y-0 opacity-100'
                      : 'pointer-events-none -translate-y-1 opacity-0'
                  }`}
                >
                  <div
                    className={`relative rounded-b-xl rounded-t-sm border-x border-b border-t-2 border-slate-200/90 border-t-blue-600 bg-white shadow-xl shadow-slate-900/10 dark:border-gray-800 dark:border-t-blue-500 dark:bg-gray-900 dark:shadow-black/50 ${
                      useTwoCols ? 'w-[540px]' : 'w-[300px]'
                    }`}
                  >
                    {/* Mũi tên tam giác (Caret) hướng lên chỉ vào mục cha */}
                    <span
                      aria-hidden="true"
                      className={`absolute -top-[6px] h-2.5 w-2.5 rotate-45 border-l-2 border-t-2 border-blue-600 bg-white dark:border-blue-500 dark:bg-gray-900 ${
                        alignRight ? 'right-8' : 'left-8'
                      }`}
                    />

                    {/* Danh sách công cụ bên trong */}
                    <div
                      className={`max-h-[70vh] overflow-y-auto p-2 ${
                        useTwoCols ? 'grid grid-cols-2 gap-1' : 'flex flex-col gap-0.5'
                      }`}
                    >
                      {tools.map((tool) => {
                        const Icon = tool.icon;
                        const isComingSoon = tool.status === 'coming_soon';
                        const isMaintenance = tool.status === 'maintenance';
                        const isToolActive = location.pathname === `/${tool.slug}`;

                        if (isComingSoon) {
                          return (
                            <div
                              key={tool.slug}
                              role="menuitem"
                              aria-disabled="true"
                              className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm opacity-55"
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                                  style={{ backgroundColor: `${tool.accent}18`, color: tool.accent }}
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <span className="truncate font-medium text-slate-600 dark:text-slate-400">
                                  {tool.shortTitle}
                                </span>
                              </span>
                              <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-gray-800 dark:text-slate-400">
                                Sắp ra mắt
                              </span>
                            </div>
                          );
                        }

                        const itemContent = (
                          <>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-transform duration-150 group-hover:scale-105"
                                style={{ backgroundColor: `${tool.accent}1A`, color: tool.accent }}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="truncate font-medium">{tool.shortTitle}</span>
                            </span>

                            {isMaintenance ? (
                              <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-600 dark:text-amber-400">
                                Bảo trì
                              </span>
                            ) : tool.badge ? (
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                                  tool.badge === 'Mới'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : tool.badge === 'Nổi bật'
                                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {tool.badge}
                              </span>
                            ) : null}
                          </>
                        );

                        const itemClass = `group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                          isToolActive
                            ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                            : 'text-slate-700 hover:bg-slate-100/90 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-gray-800 dark:hover:text-white'
                        }`;

                        if (tool.externalUrl && !isMaintenance) {
                          return (
                            <a
                              key={tool.slug}
                              href={tool.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              role="menuitem"
                              onClick={() => setOpenCategory(null)}
                              className={itemClass}
                            >
                              {itemContent}
                            </a>
                          );
                        }

                        return (
                          <Link
                            key={tool.slug}
                            to={`/${tool.slug}`}
                            role="menuitem"
                            onClick={() => setOpenCategory(null)}
                            className={itemClass}
                          >
                            {itemContent}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Hành động bên phải: Tìm nhanh (Ctrl K) + Dark/Light Mode + Hamburger Mobile */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Tìm nhanh công cụ và sản phẩm"
            className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 transition-colors hover:border-blue-300 hover:text-slate-800 dark:border-gray-800 dark:bg-gray-900 dark:text-slate-400 dark:hover:border-gray-700"
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="hidden xl:inline">Tìm nhanh...</span>
            <kbd className="hidden whitespace-nowrap rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-400 dark:border-gray-700 dark:bg-gray-800 sm:inline">
              Ctrl K
            </kbd>
          </button>

          <ThemeToggle theme={theme} onSelectTheme={onSelectTheme} />

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Mở menu"
            aria-expanded={mobileOpen}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 lg:hidden dark:border-gray-800 dark:bg-gray-900 dark:text-slate-300"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Menu Mobile / Tablet: Accordion theo danh mục */}
      {mobileOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="max-h-[calc(100vh-4.25rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="space-y-2">
            {/* Liên kết nhanh Trang chủ */}
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                  isActive
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-gray-800'
                }`
              }
            >
              <Compass className="h-4 w-4" />
              Trang chủ – Kho công cụ
            </NavLink>

            {/* Danh mục Accordion */}
            {categoryGroups.map(({ category, tools }) => {
              const isExpanded = Boolean(openAccordions[category.id]);
              const isActiveGroup = activeCategoryId === category.id;

              return (
                <div
                  key={category.id}
                  className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/50 dark:border-gray-800 dark:bg-gray-950/50"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleAccordion(category.id)}
                    className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                      isActiveGroup
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {category.label}
                      <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-gray-800 dark:text-slate-400">
                        {tools.length}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-blue-600 dark:text-blue-400' : 'text-slate-400'
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <ul className="space-y-0.5 border-t border-slate-200/70 bg-white p-1.5 dark:border-gray-800 dark:bg-gray-900">
                      {tools.map((tool) => {
                        const Icon = tool.icon;
                        const isComingSoon = tool.status === 'coming_soon';
                        const isMaintenance = tool.status === 'maintenance';
                        const isToolActive = location.pathname === `/${tool.slug}`;

                        if (isComingSoon) {
                          return (
                            <li
                              key={tool.slug}
                              className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm opacity-55"
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                                  style={{ backgroundColor: `${tool.accent}18`, color: tool.accent }}
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <span className="truncate font-medium text-slate-600 dark:text-slate-400">
                                  {tool.shortTitle}
                                </span>
                              </span>
                              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-gray-800 dark:text-slate-400">
                                Sắp ra mắt
                              </span>
                            </li>
                          );
                        }

                        const mobileLinkClass = `flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                          isToolActive
                            ? 'bg-blue-50 font-semibold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-gray-800'
                        }`;

                        const mobileContent = (
                          <>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                                style={{ backgroundColor: `${tool.accent}1A`, color: tool.accent }}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="truncate font-medium">{tool.shortTitle}</span>
                            </span>
                            {isMaintenance ? (
                              <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-600 dark:text-amber-400">
                                Bảo trì
                              </span>
                            ) : tool.badge ? (
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                                  tool.badge === 'Mới'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : tool.badge === 'Nổi bật'
                                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {tool.badge}
                              </span>
                            ) : null}
                          </>
                        );

                        return (
                          <li key={tool.slug}>
                            {tool.externalUrl && !isMaintenance ? (
                              <a
                                href={tool.externalUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={() => setMobileOpen(false)}
                                className={mobileLinkClass}
                              >
                                {mobileContent}
                              </a>
                            ) : (
                              <Link
                                to={`/${tool.slug}`}
                                onClick={() => setMobileOpen(false)}
                                className={mobileLinkClass}
                              >
                                {mobileContent}
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}

            {/* Liên kết Giới thiệu */}
            <NavLink
              to="/gioi-thieu"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  isActive
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-gray-800'
                }`
              }
            >
              <Info className="h-4 w-4" />
              Giới thiệu &amp; Bảo hành
            </NavLink>
          </div>
        </nav>
      )}
    </header>
  );
}
