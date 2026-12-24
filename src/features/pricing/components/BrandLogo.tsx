import {
  Cloud,
  Layers,
  Palette,
  Shield,
} from 'lucide-react';
import type { BrandKind, BrandVisual } from '../lib/pricingGroups';

export type BrandTone = 'red' | 'emerald' | 'orange' | 'amber' | 'blue' | 'cyan' | 'violet' | 'slate';

export interface BrandStyleClasses {
  cyberIconBox: string;
  lightIconBox: string;
  cyberActivePill: string;
  cyberLifetimeCard: string;
  lightLifetimeCard: string;
  lifetimeBadge: string;
  lightLifetimePill: string;
}

/**
 * Bảng ánh xạ class Tailwind CỐ ĐỊNH 100% (không nối chuỗi động)
 * để Tailwind JIT giữ nguyên toàn bộ class khi build production.
 */
export const BRAND_TONE_CLASSES: Record<BrandTone, BrandStyleClasses> = {
  red: {
    cyberIconBox:
      'bg-red-500/10 border border-red-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(239,68,68,0.45)]',
    lightIconBox:
      'bg-red-50 border border-red-100 dark:bg-red-500/10 dark:border-red-500/20',
    cyberActivePill:
      'bg-red-500/15 border-red-500/60 text-red-200 shadow-[0_0_14px_-2px_rgba(239,68,68,0.48)]',
    cyberLifetimeCard:
      'border-red-400/50 shadow-[0_0_26px_-6px_rgba(239,68,68,0.38)]',
    lightLifetimeCard:
      'border-red-300 ring-1 ring-red-200/80 hover:border-red-400 dark:border-red-500/45 dark:ring-red-500/20',
    lifetimeBadge:
      'border-red-400/60 bg-red-500/15 text-red-700 shadow-[0_0_12px_rgba(239,68,68,0.28)] dark:text-red-300',
    lightLifetimePill:
      'border-red-500 bg-red-600 text-white shadow-[0_0_14px_-2px_rgba(239,68,68,0.5)]',
  },
  emerald: {
    cyberIconBox:
      'bg-emerald-500/10 border border-emerald-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(16,185,129,0.45)]',
    lightIconBox:
      'bg-emerald-50 border border-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/20',
    cyberActivePill:
      'bg-emerald-500/15 border-emerald-400/60 text-emerald-200 shadow-[0_0_14px_-2px_rgba(16,185,129,0.48)]',
    cyberLifetimeCard:
      'border-emerald-400/50 shadow-[0_0_26px_-6px_rgba(16,185,129,0.38)]',
    lightLifetimeCard:
      'border-emerald-300 ring-1 ring-emerald-200/80 hover:border-emerald-400 dark:border-emerald-500/45 dark:ring-emerald-500/20',
    lifetimeBadge:
      'border-emerald-400/60 bg-emerald-500/15 text-emerald-700 shadow-[0_0_12px_rgba(16,185,129,0.28)] dark:text-emerald-300',
    lightLifetimePill:
      'border-emerald-500 bg-emerald-600 text-white shadow-[0_0_14px_-2px_rgba(16,185,129,0.5)]',
  },
  orange: {
    cyberIconBox:
      'bg-orange-500/10 border border-orange-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(249,115,22,0.45)]',
    lightIconBox:
      'bg-orange-50 border border-orange-100 dark:bg-orange-500/10 dark:border-orange-500/20',
    cyberActivePill:
      'bg-orange-500/15 border-orange-400/60 text-orange-200 shadow-[0_0_14px_-2px_rgba(249,115,22,0.48)]',
    cyberLifetimeCard:
      'border-orange-400/50 shadow-[0_0_26px_-6px_rgba(249,115,22,0.38)]',
    lightLifetimeCard:
      'border-orange-300 ring-1 ring-orange-200/80 hover:border-orange-400 dark:border-orange-500/45 dark:ring-orange-500/20',
    lifetimeBadge:
      'border-orange-400/60 bg-orange-500/15 text-orange-700 shadow-[0_0_12px_rgba(249,115,22,0.28)] dark:text-orange-300',
    lightLifetimePill:
      'border-orange-500 bg-orange-600 text-white shadow-[0_0_14px_-2px_rgba(249,115,22,0.5)]',
  },
  amber: {
    cyberIconBox:
      'bg-amber-500/15 border border-amber-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_22px_-4px_rgba(245,158,11,0.55)]',
    lightIconBox:
      'bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:border-amber-400/30',
    cyberActivePill:
      'bg-amber-500/15 border-amber-400/60 text-amber-200 shadow-[0_0_14px_-2px_rgba(245,158,11,0.5)]',
    cyberLifetimeCard:
      'border-amber-400/50 shadow-[0_0_26px_-6px_rgba(245,158,11,0.38)]',
    lightLifetimeCard:
      'border-amber-300 ring-1 ring-amber-200/80 hover:border-amber-400 dark:border-amber-500/45 dark:ring-amber-500/20',
    lifetimeBadge:
      'border-amber-400/60 bg-amber-500/15 text-amber-700 shadow-[0_0_12px_rgba(245,158,11,0.28)] dark:text-amber-300',
    lightLifetimePill:
      'border-amber-500 bg-amber-500 text-white shadow-[0_0_14px_-2px_rgba(245,158,11,0.5)]',
  },
  blue: {
    cyberIconBox:
      'bg-blue-500/10 border border-blue-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(59,130,246,0.45)]',
    lightIconBox:
      'bg-blue-50 border border-blue-100 dark:bg-blue-500/10 dark:border-blue-500/20',
    cyberActivePill:
      'bg-blue-500/15 border-blue-400/60 text-blue-200 shadow-[0_0_14px_-2px_rgba(59,130,246,0.48)]',
    cyberLifetimeCard:
      'border-blue-400/50 shadow-[0_0_26px_-6px_rgba(59,130,246,0.38)]',
    lightLifetimeCard:
      'border-blue-300 ring-1 ring-blue-200/80 hover:border-blue-400 dark:border-blue-500/45 dark:ring-blue-500/20',
    lifetimeBadge:
      'border-blue-400/60 bg-blue-500/15 text-blue-700 shadow-[0_0_12px_rgba(59,130,246,0.28)] dark:text-blue-300',
    lightLifetimePill:
      'border-blue-500 bg-blue-600 text-white shadow-[0_0_14px_-2px_rgba(59,130,246,0.5)]',
  },
  cyan: {
    cyberIconBox:
      'bg-cyan-500/10 border border-cyan-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(6,182,212,0.45)]',
    lightIconBox:
      'bg-cyan-50 border border-cyan-100 dark:bg-cyan-500/10 dark:border-cyan-500/20',
    cyberActivePill:
      'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 shadow-[0_0_14px_-2px_rgba(6,182,212,0.48)]',
    cyberLifetimeCard:
      'border-cyan-400/50 shadow-[0_0_26px_-6px_rgba(6,182,212,0.38)]',
    lightLifetimeCard:
      'border-cyan-300 ring-1 ring-cyan-200/80 hover:border-cyan-400 dark:border-cyan-500/45 dark:ring-cyan-500/20',
    lifetimeBadge:
      'border-cyan-400/60 bg-cyan-500/15 text-cyan-700 shadow-[0_0_12px_rgba(6,182,212,0.28)] dark:text-cyan-300',
    lightLifetimePill:
      'border-cyan-500 bg-cyan-600 text-white shadow-[0_0_14px_-2px_rgba(6,182,212,0.5)]',
  },
  violet: {
    cyberIconBox:
      'bg-violet-500/10 border border-violet-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(139,92,246,0.45)]',
    lightIconBox:
      'bg-violet-50 border border-violet-100 dark:bg-violet-500/10 dark:border-violet-500/20',
    cyberActivePill:
      'bg-violet-500/15 border-violet-400/60 text-violet-200 shadow-[0_0_14px_-2px_rgba(139,92,246,0.48)]',
    cyberLifetimeCard:
      'border-violet-400/50 shadow-[0_0_26px_-6px_rgba(139,92,246,0.38)]',
    lightLifetimeCard:
      'border-violet-300 ring-1 ring-violet-200/80 hover:border-violet-400 dark:border-violet-500/45 dark:ring-violet-500/20',
    lifetimeBadge:
      'border-violet-400/60 bg-violet-500/15 text-violet-700 shadow-[0_0_12px_rgba(139,92,246,0.28)] dark:text-violet-300',
    lightLifetimePill:
      'border-violet-500 bg-violet-600 text-white shadow-[0_0_14px_-2px_rgba(139,92,246,0.5)]',
  },
  slate: {
    cyberIconBox:
      'bg-white/[0.06] border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
    lightIconBox:
      'bg-slate-100 border border-slate-200 dark:bg-white/10 dark:border-white/15',
    cyberActivePill:
      'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 shadow-[0_0_14px_-2px_rgba(6,182,212,0.42)]',
    cyberLifetimeCard:
      'border-white/30 shadow-[0_0_26px_-6px_rgba(255,255,255,0.22)]',
    lightLifetimeCard:
      'border-slate-400 ring-1 ring-slate-300/80 hover:border-slate-500 dark:border-white/30 dark:ring-white/15',
    lifetimeBadge:
      'border-slate-400/60 bg-slate-500/15 text-slate-700 shadow-[0_0_12px_rgba(148,163,184,0.28)] dark:text-zinc-200',
    lightLifetimePill:
      'border-slate-800 bg-slate-900 text-white shadow-sm dark:border-white/40 dark:bg-white/20',
  },
};

export const BRAND_CYBER_ACTIVE_TEXT: Record<BrandTone, string> = {
  red: 'text-red-200',
  emerald: 'text-emerald-200',
  orange: 'text-orange-200',
  amber: 'text-amber-200',
  blue: 'text-blue-200',
  cyan: 'text-cyan-200',
  violet: 'text-violet-200',
  slate: 'text-cyan-200',
};

export function getBrandTone(kind: BrandKind): BrandTone {
  switch (kind) {
    case 'youtube':
    case 'netflix':
    case 'adobe':
      return 'red';
    case 'spotify':
    case 'chatgpt':
    case 'duolingo':
      return 'emerald';
    case 'claude':
    case 'office':
      return 'orange';
    case 'locket':
    case 'hma':
      return 'amber';
    case 'canva':
    case 'cursor':
      return 'violet';
    case 'gemini':
    case 'googleone':
    case 'icloud':
    case 'nordvpn':
    case 'vpn':
      return 'blue';
    case 'elsa':
      return 'cyan';
    case 'capcut':
    case 'grok':
      return 'slate';
    default:
      return 'slate';
  }
}

interface Props {
  brand: BrandVisual;
  isCyber: boolean;
}

export function BrandLogo({ brand, isCyber }: Props) {
  const tone = getBrandTone(brand.kind);
  const style = BRAND_TONE_CLASSES[tone];

  const renderSvg = () => {
    switch (brand.kind) {
      case 'youtube':
        return (
          <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden="true">
            <rect x="0.5" y="0.5" width="27" height="19" rx="5.5" fill="#FF0000" />
            <polygon points="11.2,6.2 11.2,13.8 18.2,10" fill="#FFFFFF" />
          </svg>
        );
      case 'netflix':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <path d="M5.5 2.5h3.8v19H5.5z" fill="#B20710" />
            <path d="M14.7 2.5h3.8v19h-3.8z" fill="#B20710" />
            <path d="M5.5 2.5h3.8l9.2 19h-3.8z" fill="#E50914" />
          </svg>
        );
      case 'spotify':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <circle cx="12" cy="12" r="10.5" fill="#1DB954" />
            <path
              d="M7.2 9.8c3.2-.9 6.9-.6 9.8.9M7.9 12.9c2.6-.7 5.5-.5 7.9.8M8.7 15.8c2-.5 4.2-.3 6.1.6"
              fill="none"
              stroke="#09090B"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'chatgpt':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <g fill="none" stroke="#10A37F" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3.2a4.2 4.2 0 0 1 3.7 2.2 4.2 4.2 0 0 1 4.1 4.9 4.2 4.2 0 0 1-1.3 5.9 4.2 4.2 0 0 1-5.2 3.9 4.2 4.2 0 0 1-5.9-1.5 4.2 4.2 0 0 1-3.2-5.4 4.2 4.2 0 0 1 2.2-5.7A4.2 4.2 0 0 1 12 3.2Z" />
              <polygon points="12,8.4 15.1,10.2 15.1,13.8 12,15.6 8.9,13.8 8.9,10.2" />
              <path d="M12 8.4V4.4M15.1 10.2l3.4-2M15.1 13.8l3.4 2M12 15.6v4M8.9 13.8l-3.4 2M8.9 10.2l-3.4-2" />
            </g>
          </svg>
        );
      case 'claude':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <g stroke="#E07A5F" strokeWidth="1.9" strokeLinecap="round">
              <line x1="12" y1="3" x2="12" y2="21" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" />
              <line x1="18.4" y1="5.6" x2="5.6" y2="18.4" />
              <line x1="7.5" y1="3.8" x2="16.5" y2="20.2" />
              <line x1="20.2" y1="7.5" x2="3.8" y2="16.5" />
            </g>
          </svg>
        );
      case 'gemini':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <defs>
              <linearGradient id="ktit-gemini-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="50%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#818CF8" />
              </linearGradient>
            </defs>
            <path
              d="M12 2.2C12.8 7.5 16.5 11.2 21.8 12C16.5 12.8 12.8 16.5 12 21.8C11.2 16.5 7.5 12.8 2.2 12C7.5 11.2 11.2 7.5 12 2.2Z"
              fill="url(#ktit-gemini-grad)"
            />
          </svg>
        );
      case 'canva':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <defs>
              <linearGradient id="ktit-canva-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00C4CC" />
                <stop offset="55%" stopColor="#3B82F6" />
                <stop offset="100%" stopColor="#8B5CF6" />
              </linearGradient>
            </defs>
            <circle cx="12" cy="12" r="10.5" fill="url(#ktit-canva-grad)" />
            <path
              d="M15.4 8.7c-.8-.9-1.9-1.4-3.1-1.4-2.5 0-4.4 2.1-4.4 4.7s1.9 4.7 4.4 4.7c1.4 0 2.5-.6 3.3-1.6"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'googleone':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <defs>
              <clipPath id="ktit-g1-clip">
                {/* Thân dọc bo tròn 2 đầu */}
                <rect x="11.4" y="2.2" width="4.8" height="19.6" rx="2.4" />
                {/* Nhánh chéo trên bên trái nối liền mượt vào đỉnh */}
                <path d="M12.23 2.78a2.4 2.4 0 0 1 3.14 3.63l-5.6 4.82a2.4 2.4 0 1 1-3.14-3.63l5.6-4.82Z" />
              </clipPath>
            </defs>
            <g clipPath="url(#ktit-g1-clip)">
              {/* Nhánh chéo trái: Vàng */}
              <rect x="0" y="0" width="11.45" height="24" fill="#FBBC04" />
              {/* Đỉnh trên + lát cắt chéo lên phải: Đỏ */}
              <polygon points="11.4,0 24,0 24,5.4 11.4,9.8" fill="#EA4335" />
              {/* Thân giữa: Xanh dương */}
              <polygon points="11.4,9.8 24,5.4 24,18.4 11.4,14.6" fill="#4285F4" />
              {/* Chân dưới + lát cắt chéo xuống phải: Xanh lá */}
              <polygon points="11.4,14.6 24,18.4 24,24 11.4,24" fill="#34A853" />
            </g>
          </svg>
        );
      case 'office':
        return (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <rect x="2.5" y="2.5" width="8.8" height="8.8" rx="1.4" fill="#F25022" />
            <rect x="12.7" y="2.5" width="8.8" height="8.8" rx="1.4" fill="#7FBA00" />
            <rect x="2.5" y="12.7" width="8.8" height="8.8" rx="1.4" fill="#00A4EF" />
            <rect x="12.7" y="12.7" width="8.8" height="8.8" rx="1.4" fill="#FFB900" />
          </svg>
        );
      case 'locket':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <defs>
              <linearGradient id="ktit-locket-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.6" fill="url(#ktit-locket-gold)" />
            <path
              d="M12 16.9s-4.7-2.9-4.7-6.1a2.7 2.7 0 0 1 4.7-1.8 2.7 2.7 0 0 1 4.7 1.8c0 3.2-4.7 6.1-4.7 6.1Z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'icloud':
        return <Cloud className="h-5 w-5 text-sky-400" strokeWidth={1.9} />;
      case 'capcut':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            {/* Chuẩn CapCut: 2 dải cắt chéo đối xứng trên nền đen bo góc */}
            <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#111113" stroke="rgba(255,255,255,0.14)" strokeWidth="0.9" />
            <path
              d="M16.8 7.4L7.2 12.7c-.55.3-.9.88-.9 1.5v1.1c0 .95.77 1.7 1.7 1.7h6.3c.93 0 1.7-.75 1.7-1.7v-.35"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.95"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M16.8 16.6L7.2 11.3c-.55-.3-.9-.88-.9-1.5V8.7c0-.95.77-1.7 1.7-1.7h6.3c.93 0 1.7.75 1.7 1.7v.35"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.95"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case 'cursor':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            {/* Chuẩn Cursor AI: khối lập phương lục giác 3D với mũi tên con trỏ sáng */}
            <polygon points="12,2.2 20.5,7.1 20.5,16.9 12,21.8 3.5,16.9 3.5,7.1" fill="#18181B" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
            <polygon points="12,2.2 20.5,7.1 12,12 3.5,7.1" fill="#52525B" />
            <polygon points="12,12 20.5,7.1 20.5,16.9 12,21.8" fill="#27272A" />
            <polygon points="12,12 12,21.8 3.5,16.9 3.5,7.1" fill="#3F3F46" />
            {/* Mũi tên tam giác Cursor sắc nét ở mặt trước */}
            <polygon points="12,4.4 18.8,8.3 12,19.4 12,12 5.2,8.3" fill="#FFFFFF" fillOpacity="0.94" />
            <polygon points="12,12 18.8,8.3 12,19.4" fill="#D4D4D8" />
          </svg>
        );
      case 'grok':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            {/* Chuẩn xAI Grok: vòng quỹ đạo hở kèm nét chéo sắc nét trên nền đen */}
            <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#09090B" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
            <path
              d="M16.2 8.4a5.6 5.6 0 1 0 1.4 3.7"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <line
              x1="7.2"
              y1="16.8"
              x2="17.4"
              y2="6.6"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'elsa':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            {/* Chuẩn ELSA Speak: vòng tròn gradient xanh ngọc-tím kèm sóng giọng nói & chữ e cách điệu */}
            <defs>
              <linearGradient id="ktit-elsa-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="55%" stopColor="#0EA5E9" />
                <stop offset="100%" stopColor="#6366F1" />
              </linearGradient>
            </defs>
            <circle cx="12" cy="12" r="10.2" fill="url(#ktit-elsa-grad)" />
            <path
              d="M7.8 12.2h7.6c.2-2.2-1.4-3.8-3.6-3.8-2.3 0-4.1 1.7-4.1 4s1.8 4 4.3 4c1.4 0 2.6-.5 3.4-1.4"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="16.4" cy="7.6" r="1.2" fill="#A5F3FC" />
          </svg>
        );
      case 'duolingo':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            {/* Chuẩn Duolingo: mặt cú xanh lá Duo với đôi mắt to & mỏ vàng cam */}
            <path
              d="M5.5 6.4c0-1.2 1.2-1.9 2.2-1.2l1.6 1.1c.8-.3 1.7-.5 2.7-.5s1.9.2 2.7.5l1.6-1.1c1-.7 2.2 0 2.2 1.2v4.8c0 4.5-2.9 7.8-6.5 7.8S5.5 15.7 5.5 11.2V6.4Z"
              fill="#58CC02"
            />
            {/* Vành mắt xanh nhạt */}
            <circle cx="9.2" cy="11.2" r="2.9" fill="#89E219" />
            <circle cx="14.8" cy="11.2" r="2.9" fill="#89E219" />
            {/* Tròng trắng */}
            <circle cx="9.2" cy="11.2" r="2.2" fill="#FFFFFF" />
            <circle cx="14.8" cy="11.2" r="2.2" fill="#FFFFFF" />
            {/* Con ngươi */}
            <circle cx="9.5" cy="11.2" r="1.15" fill="#1F2937" />
            <circle cx="14.5" cy="11.2" r="1.15" fill="#1F2937" />
            <circle cx="9.9" cy="10.7" r="0.38" fill="#FFFFFF" />
            <circle cx="14.9" cy="10.7" r="0.38" fill="#FFFFFF" />
            {/* Mỏ cú vàng cam */}
            <path d="M10.8 13.8c0-.7.55-1.1 1.2-1.1s1.2.4 1.2 1.1c0 .9-.65 1.8-1.2 2.1-.55-.3-1.2-1.2-1.2-2.1Z" fill="#FF9600" />
          </svg>
        );
      case 'nordvpn':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            {/* Chuẩn NordVPN: hình tròn xanh dương Nord với đỉnh núi tuyết trắng đặc trưng */}
            <circle cx="12" cy="12" r="10.2" fill="#4687FF" />
            <path
              d="M4.8 16.4a8.2 8.2 0 0 1 14.4 0l-2.6-4.7-1.6 2.5-2.2-4.2-2.4 4.2-1.5-2.2-4.1 4.4Z"
              fill="#FFFFFF"
            />
            <path
              d="M10.4 14.2l2.4-4.2 1.5 2.8-1.4 1.4-2.5 0Z"
              fill="#DBEAFE"
            />
          </svg>
        );
      case 'hma':
        return (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            {/* Chuẩn HMA VPN: nền vàng đặc trưng với mặt chú lừa đeo mặt nạ/tai dựng */}
            <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#FFCC00" />
            {/* 2 tai lừa */}
            <path d="M7.6 10.2L6.2 5.4c-.2-.7.6-1.2 1.2-.8l3.1 2.4" fill="#1E293B" />
            <path d="M16.4 10.2l1.4-4.8c.2-.7-.6-1.2-1.2-.8l-3.1 2.4" fill="#1E293B" />
            {/* Đầu & mõm */}
            <ellipse cx="12" cy="13.2" rx="5.3" ry="5.1" fill="#1E293B" />
            <ellipse cx="12" cy="15.3" rx="3.3" ry="2.2" fill="#FFFFFF" />
            {/* Mắt sáng */}
            <circle cx="9.9" cy="11.7" r="1.15" fill="#FFFFFF" />
            <circle cx="14.1" cy="11.7" r="1.15" fill="#FFFFFF" />
            <circle cx="10.1" cy="11.7" r="0.55" fill="#0F172A" />
            <circle cx="13.9" cy="11.7" r="0.55" fill="#0F172A" />
            {/* Lỗ mũi */}
            <circle cx="10.8" cy="15.1" r="0.5" fill="#1E293B" />
            <circle cx="13.2" cy="15.1" r="0.5" fill="#1E293B" />
          </svg>
        );
      case 'vpn':
        return <Shield className="h-5 w-5 text-blue-400" strokeWidth={1.9} />;
      case 'adobe':
        return <Palette className="h-5 w-5 text-red-400" strokeWidth={1.9} />;
      default:
        return <Layers className="h-5 w-5 text-cyan-400" strokeWidth={1.9} />;
    }
  };

  return (
    <span
      className={`tet-preserve flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
        isCyber ? style.cyberIconBox : style.lightIconBox
      }`}
    >
      {renderSvg()}
    </span>
  );
}
