import React from 'react';

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string | number> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  columns?: number;
  size?: 'sm' | 'md';
}

/**
 * Reusable segmented pill/button selector for theme, device tier, FPS, and filter tabs.
 */
export default function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  columns,
  size = 'sm',
}: SegmentedControlProps<T>) {
  const containerStyle: React.CSSProperties = columns
    ? { display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: '8px' }
    : { display: 'flex', gap: '12px' };

  return (
    <div style={containerStyle}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            style={{
              ...(columns ? {} : { flex: 1 }),
              padding: size === 'md' ? '12px' : '9px 6px',
              borderRadius: 'var(--radius-sm)',
              border: `1.5px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
              background: active ? 'var(--primary-light)' : 'transparent',
              color: active ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: active ? '800' : '600',
              fontSize: size === 'md' ? '14px' : '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              transition: 'all 0.2s',
              cursor: 'pointer',
            }}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
