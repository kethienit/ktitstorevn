import {
  Cloud,
  Cpu,
  GraduationCap,
  Layers,
  Palette,
  Shield,
  Video,
} from 'lucide-react';
import type { BrandKind, BrandVisual } from '../lib/pricingGroups';

export type BrandTone = 'red' | 'emerald' | 'orange' | 'amber' | 'blue' | 'cyan' | 'violet' | 'slate';

export interface BrandStyleClasses {
  cyberIconBox: string;
  lightIconBox: string;
  cyberActivePill: string;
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
  },
  emerald: {
    cyberIconBox:
      'bg-emerald-500/10 border border-emerald-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(16,185,129,0.45)]',
    lightIconBox:
      'bg-emerald-50 border border-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/20',
    cyberActivePill:
      'bg-emerald-500/15 border-emerald-400/60 text-emerald-200 shadow-[0_0_14px_-2px_rgba(16,185,129,0.48)]',
  },
  orange: {
    cyberIconBox:
      'bg-orange-500/10 border border-orange-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(249,115,22,0.45)]',
    lightIconBox:
      'bg-orange-50 border border-orange-100 dark:bg-orange-500/10 dark:border-orange-500/20',
    cyberActivePill:
      'bg-orange-500/15 border-orange-400/60 text-orange-200 shadow-[0_0_14px_-2px_rgba(249,115,22,0.48)]',
  },
  amber: {
    cyberIconBox:
      'bg-amber-500/15 border border-amber-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_22px_-4px_rgba(245,158,11,0.55)]',
    lightIconBox:
      'bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:border-amber-400/30',
    cyberActivePill:
      'bg-amber-500/15 border-amber-400/60 text-amber-200 shadow-[0_0_14px_-2px_rgba(245,158,11,0.5)]',
  },
  blue: {
    cyberIconBox:
      'bg-blue-500/10 border border-blue-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(59,130,246,0.45)]',
    lightIconBox:
      'bg-blue-50 border border-blue-100 dark:bg-blue-500/10 dark:border-blue-500/20',
    cyberActivePill:
      'bg-blue-500/15 border-blue-400/60 text-blue-200 shadow-[0_0_14px_-2px_rgba(59,130,246,0.48)]',
  },
  cyan: {
    cyberIconBox:
      'bg-cyan-500/10 border border-cyan-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(6,182,212,0.45)]',
    lightIconBox:
      'bg-cyan-50 border border-cyan-100 dark:bg-cyan-500/10 dark:border-cyan-500/20',
    cyberActivePill:
      'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 shadow-[0_0_14px_-2px_rgba(6,182,212,0.48)]',
  },
  violet: {
    cyberIconBox:
      'bg-violet-500/10 border border-violet-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_20px_-4px_rgba(139,92,246,0.45)]',
    lightIconBox:
      'bg-violet-50 border border-violet-100 dark:bg-violet-500/10 dark:border-violet-500/20',
    cyberActivePill:
      'bg-violet-500/15 border-violet-400/60 text-violet-200 shadow-[0_0_14px_-2px_rgba(139,92,246,0.48)]',
  },
  slate: {
    cyberIconBox:
      'bg-white/[0.06] border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
    lightIconBox:
      'bg-slate-100 border border-slate-200 dark:bg-white/10 dark:border-white/15',
    cyberActivePill:
      'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 shadow-[0_0_14px_-2px_rgba(6,182,212,0.42)]',
  },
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
      return 'amber';
    case 'canva':
    case 'cursor':
      return 'violet';
    case 'gemini':
    case 'googleone':
    case 'icloud':
    case 'vpn':
      return 'blue';
    case 'elsa':
    case 'capcut':
      return 'cyan';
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
            <path d="M12.5 4.2v15.6" stroke="#4285F4" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M8.4 8.2L12.5 4.4" stroke="#EA4335" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M12.5 10.6v4.6" stroke="#FBBC05" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M12.5 15.2v4.6" stroke="#34A853" strokeWidth="3.6" strokeLinecap="round" />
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
        return <Video className="h-5 w-5 text-cyan-400" strokeWidth={1.9} />;
      case 'vpn':
        return <Shield className="h-5 w-5 text-blue-400" strokeWidth={1.9} />;
      case 'duolingo':
        return <GraduationCap className="h-5 w-5 text-emerald-400" strokeWidth={1.9} />;
      case 'elsa':
        return <GraduationCap className="h-5 w-5 text-cyan-400" strokeWidth={1.9} />;
      case 'adobe':
        return <Palette className="h-5 w-5 text-red-400" strokeWidth={1.9} />;
      case 'cursor':
        return <Cpu className="h-5 w-5 text-violet-400" strokeWidth={1.9} />;
      default:
        return <Layers className="h-5 w-5 text-cyan-400" strokeWidth={1.9} />;
    }
  };

  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
        isCyber ? style.cyberIconBox : style.lightIconBox
      }`}
    >
      {renderSvg()}
    </span>
  );
}
