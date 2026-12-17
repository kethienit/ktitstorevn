import { ChevronRight, Folder, FolderOpen } from 'lucide-react';
import type { DriveBreadcrumbNode, DriveFolderItem } from '../../drive-gallery/types';

interface Props {
  breadcrumbs: DriveBreadcrumbNode[];
  subfolders: DriveFolderItem[];
  totalCount: number;
  filteredCount: number;
  isFiltered: boolean;
  hasMoreRemote?: boolean;
  hideRootOnlyBreadcrumb?: boolean;
  onNavigateBreadcrumb: (index: number) => void;
  onOpenFolder: (folder: DriveFolderItem) => void;
}

export function FolderBreadcrumb({
  breadcrumbs,
  subfolders,
  totalCount,
  filteredCount,
  isFiltered,
  hasMoreRemote = false,
  hideRootOnlyBreadcrumb = false,
  onNavigateBreadcrumb,
  onOpenFolder,
}: Props) {
  const showBreadcrumbBar =
    breadcrumbs.length > 0 && !(hideRootOnlyBreadcrumb && breadcrumbs.length <= 1);

  if (!showBreadcrumbBar && subfolders.length === 0) return null;

  const plusSuffix = hasMoreRemote ? '+' : '';
  const countText = isFiltered
    ? `${filteredCount} / ${totalCount}${plusSuffix} ảnh`
    : `${totalCount}${plusSuffix} ảnh`;

  return (
    <div className="space-y-3">
      {showBreadcrumbBar && (
        <nav
          aria-label="Đường dẫn thư mục"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-zinc-900/80"
        >
          {breadcrumbs.map((node, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={node.id} className="flex shrink-0 items-center gap-1">
                {idx > 0 && (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-zinc-600" />
                )}
                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => onNavigateBreadcrumb(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold transition ${
                    isLast
                      ? 'bg-sky-50 text-sky-700 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white'
                  }`}
                >
                  {isLast ? (
                    <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Folder className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="max-w-[180px] truncate">{node.name}</span>
                  {isLast && (
                    <span className="num rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200">
                      · {countText}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </nav>
      )}

      {subfolders.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {subfolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => onOpenFolder(folder)}
              className="group flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left transition hover:border-sky-400 hover:bg-sky-50/50 dark:border-white/10 dark:bg-zinc-900/85 dark:hover:border-cyan-400/50 dark:hover:bg-zinc-800/90"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-600 transition group-hover:scale-105 dark:bg-cyan-500/15 dark:text-cyan-300">
                <Folder className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800 dark:text-zinc-100">
                {folder.name}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
