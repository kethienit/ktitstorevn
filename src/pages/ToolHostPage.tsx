import { ArrowRight, ChevronRight, Home, Star } from 'lucide-react';
import { Suspense, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/ui/SeoHead';
import { useRemoteConfig } from '../hooks/useRemoteConfig';
import type { ResolvedTool } from '../lib/remoteConfig';
import { TOOL_CATEGORIES } from '../registry/tools';

interface Props {
  tool: ResolvedTool;
  pinned: boolean;
  onTogglePin: (slug: string) => void;
  onVisited: (slug: string) => void;
}

export default function ToolHostPage({ tool, pinned, onTogglePin, onVisited }: Props) {
  const { activeTools } = useRemoteConfig();
  const Component = tool.component;
  const cat = TOOL_CATEGORIES[tool.category];
  const otherTools = activeTools.filter((t) => t.slug !== tool.slug);

  useEffect(() => {
    onVisited(tool.slug);
    window.scrollTo({ top: 0 });
  }, [tool.slug, onVisited]);

  return (
    <div className="space-y-6">
      <SeoHead title={tool.title} description={tool.description} />

      {/* Thanh Breadcrumb & Ghim công cụ */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-xs dark:border-gray-800 dark:bg-gray-900">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <Link to="/" className="inline-flex items-center gap-1 font-medium hover:text-blue-600 dark:hover:text-blue-400">
            <Home className="h-3.5 w-3.5" /> Trang chủ
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-gray-600" />
          <span className="hidden sm:inline">{cat.label}</span>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-gray-600 sm:inline" />
          <span className="truncate font-semibold text-slate-800 dark:text-slate-200">{tool.shortTitle}</span>
        </nav>

        <button
          type="button"
          onClick={() => onTogglePin(tool.slug)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition-colors ${
            pinned
              ? 'bg-amber-50 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300'
              : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-gray-800'
          }`}
        >
          <Star className="h-3.5 w-3.5" fill={pinned ? 'currentColor' : 'none'} />
          {pinned ? 'Đã ghim yêu thích' : 'Ghim công cụ'}
        </button>
      </div>

      {/* Nội dung chính của tính năng */}
      <Suspense
        fallback={
          <div className="grid min-h-[360px] place-items-center rounded-2xl border border-slate-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            <div className="text-sm font-medium text-slate-400">Đang tải công cụ...</div>
          </div>
        }
      >
        {Component ? <Component /> : null}
      </Suspense>

      {/* Gợi ý tính năng khác trên KTIT Store */}
      {otherTools.length > 0 && (
        <section className="pt-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Khám phá thêm trên KTIT Store
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {otherTools.map((other) => {
              const Icon = other.icon;
              return (
                <Link
                  key={other.slug}
                  to={`/${other.slug}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-blue-300 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-500/50"
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                      style={{ background: `${other.accent}1A`, color: other.accent }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                        {other.title}
                      </span>
                      <span className="block line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                        {other.description}
                      </span>
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-600" />
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
