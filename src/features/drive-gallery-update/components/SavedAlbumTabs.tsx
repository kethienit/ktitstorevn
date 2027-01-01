import { Folder, FolderOpen, GripVertical, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SavedAlbumItem } from '../lib/savedAlbums';

interface Props {
  albums: SavedAlbumItem[];
  activeAlbumId: string;
  activeCountText?: string;
  isCyber?: boolean;
  onSelectAlbum: (album: SavedAlbumItem) => void;
  onRemoveAlbum: (albumId: string) => void;
  onReorderAlbums: (fromId: string, toId: string) => void;
}

export function SavedAlbumTabs({
  albums,
  activeAlbumId,
  activeCountText,
  isCyber = false,
  onSelectAlbum,
  onRemoveAlbum,
  onReorderAlbums,
}: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const didDragRef = useRef(false);
  const dragResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dragResetTimerRef.current !== null) window.clearTimeout(dragResetTimerRef.current);
    };
  }, []);

  if (albums.length === 0) return null;

  return (
    <div
      aria-label="Danh sách album đã lưu"
      className={`no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl border px-3 py-2 text-xs transition-colors ${
        isCyber
          ? 'border-white/15 bg-zinc-950/80'
          : 'border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-zinc-900/80'
      }`}
    >
      {albums.map((album) => {
        const isActive = album.id === activeAlbumId;
        const isDragging = draggingId === album.id;
        const isDropTarget = dragOverId === album.id && draggingId !== null && draggingId !== album.id;

        const countLabel =
          isActive && activeCountText
            ? activeCountText
            : album.count > 0
              ? `${album.count} ảnh`
              : '';

        return (
          <div
            key={album.id}
            draggable
            onDragStart={(e) => {
              didDragRef.current = true;
              setDraggingId(album.id);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', album.id);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (draggingId && draggingId !== album.id) {
                setDragOverId(album.id);
              }
            }}
            onDragLeave={() => {
              setDragOverId((cur) => (cur === album.id ? null : cur));
            }}
            onDrop={(e) => {
              e.preventDefault();
              const sourceId = draggingId || e.dataTransfer.getData('text/plain');
              if (sourceId && sourceId !== album.id) {
                onReorderAlbums(sourceId, album.id);
              }
              setDraggingId(null);
              setDragOverId(null);
            }}
            onDragEnd={() => {
              setDraggingId(null);
              setDragOverId(null);
              if (dragResetTimerRef.current !== null) {
                window.clearTimeout(dragResetTimerRef.current);
              }
              dragResetTimerRef.current = window.setTimeout(() => {
                didDragRef.current = false;
                dragResetTimerRef.current = null;
              }, 0);
            }}
            onClick={() => {
              if (didDragRef.current) return;
              onSelectAlbum(album);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectAlbum(album);
              }
            }}
            title={`${album.title} (kéo để sắp xếp)`}
            className={`group relative flex shrink-0 cursor-grab select-none items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-semibold transition active:cursor-grabbing ${
              isActive
                ? 'border-sky-200 bg-sky-50 text-sky-700 shadow-sm dark:border-cyan-400/40 dark:bg-cyan-500/15 dark:text-cyan-200'
                : 'border-slate-200/80 bg-slate-50/90 text-slate-600 hover:border-sky-300 hover:bg-white hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-cyan-400/40 dark:hover:bg-white/[0.08] dark:hover:text-white'
            } ${isDragging ? 'scale-[0.97] opacity-45' : ''} ${
              isDropTarget
                ? 'ring-2 ring-sky-400 dark:ring-cyan-400'
                : ''
            }`}
          >
            <GripVertical className="hidden h-3 w-3 shrink-0 opacity-40 transition-opacity group-hover:opacity-80 sm:block" />
            {isActive ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 opacity-75" />
            )}
            <span className="max-w-[180px] truncate">{album.title}</span>
            {countLabel && (
              <span
                className={`num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  isActive
                    ? 'bg-sky-100 text-sky-800 dark:bg-cyan-500/25 dark:text-cyan-200'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-zinc-400'
                }`}
              >
                · {countLabel}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemoveAlbum(album.id);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              aria-label={`Xóa album ${album.title} khỏi danh sách lưu`}
              title="Xóa khỏi danh sách lưu"
              className={`-mr-1 ml-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full transition sm:mr-0 sm:h-4 sm:w-4 sm:opacity-0 sm:group-hover:opacity-100 ${
                isActive
                  ? 'text-sky-600/80 hover:bg-sky-200/70 hover:text-sky-900 dark:text-cyan-300/80 dark:hover:bg-cyan-500/30 dark:hover:text-white'
                  : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:text-zinc-400 dark:hover:bg-white/15 dark:hover:text-white'
              }`}
            >
              <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
