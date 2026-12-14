import {
  Cloud,
  Cpu,
  GraduationCap,
  HardDrive,
  Music,
  Palette,
  Play,
  Shield,
  Sparkles,
  Video,
} from 'lucide-react';
import type { BrandVisual } from '../lib/pricingGroups';

interface Props {
  brand: BrandVisual;
}

export function BrandIcon({ brand }: Props) {
  const renderGlyph = () => {
    switch (brand.kind) {
      case 'youtube':
        return <Play className="h-5 w-5 fill-white text-white" />;
      case 'netflix':
        return <span className="font-black text-xl tracking-tighter text-white">N</span>;
      case 'spotify':
        return <Music className="h-5 w-5 text-white" />;
      case 'chatgpt':
      case 'claude':
      case 'gemini':
        return <Sparkles className="h-5 w-5 text-white" />;
      case 'googleone':
        return <HardDrive className="h-5 w-5 text-white" />;
      case 'icloud':
        return <Cloud className="h-5 w-5 text-white" />;
      case 'canva':
        return <span className="font-serif text-base font-bold italic text-white">Canva</span>;
      case 'capcut':
        return <Video className="h-5 w-5 text-white" />;
      case 'adobe':
        return <Palette className="h-5 w-5 text-white" />;
      case 'duolingo':
      case 'elsa':
        return <GraduationCap className="h-5 w-5 text-white" />;
      case 'vpn':
        return <Shield className="h-5 w-5 text-white" />;
      case 'cursor':
      case 'grok':
        return <Cpu className="h-5 w-5 text-white" />;
      default:
        return <span className="text-xs font-extrabold text-white">{brand.shortText}</span>;
    }
  };

  return (
    <span
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br shadow-sm ${brand.bgGradient}`}
      style={{ boxShadow: `0 6px 16px -6px ${brand.accent}66` }}
    >
      {renderGlyph()}
    </span>
  );
}
