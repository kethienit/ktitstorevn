import type { ReactNode } from 'react';
import { SlidingTrack } from './SlidingTrack';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
}

interface Props<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function SegmentedControl<T extends string>({ options, value, onChange, ariaLabel, size = 'md', className = '' }: Props<T>) {
  const pad = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-3 py-2 text-sm';
  const activeIndex = options.findIndex((o) => o.value === value);
  return (
    <SlidingTrack
      activeIndex={activeIndex}
      measureKey={options.length}
      role="radiogroup"
      ariaLabel={ariaLabel}
      className={`ktit-seg-track flex w-full gap-1 ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`ktit-seg-btn flex min-h-[38px] flex-1 items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${pad}${
              active ? ' is-active' : ''
            }`}
          >
            {o.icon}
            <span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </SlidingTrack>
  );
}
