import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Check, X, type LucideIcon } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  block = false,
  icon: Icon,
  children,
  className,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  block?: boolean;
  icon?: LucideIcon;
}) {
  const classes = [
    'btn',
    variant === 'primary' ? 'btn-primary' : variant === 'ghost' ? 'btn-ghost' : variant === 'danger' ? 'btn-danger' : 'btn-secondary',
    size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '',
    block ? 'btn-block' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={classes} disabled={disabled || loading} {...rest}>
      {loading ? <span className={variant === 'primary' ? 'spinner' : 'spinner dark'} aria-hidden /> : null}
      {!loading && Icon ? <Icon size={16} aria-hidden /> : null}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  tone,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: LucideIcon;
  tone?: 'danger';
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={['icon-btn', tone === 'danger' ? 'danger' : '', className ?? ''].filter(Boolean).join(' ')}
      {...rest}
    >
      <Icon size={16} aria-hidden />
    </button>
  );
}

export function Card({
  children,
  padded = true,
  className,
}: {
  children: ReactNode;
  padded?: boolean;
  className?: string;
}) {
  return <div className={['card', padded ? 'card-pad' : '', className ?? ''].filter(Boolean).join(' ')}>{children}</div>;
}

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'mock' | 'real' | 'brand';
  dot?: boolean;
}) {
  return (
    <span className={`badge ${tone === 'neutral' ? '' : `badge-${tone}`}`.trim()}>
      {dot ? <span className="badge-dot" aria-hidden /> : null}
      {children}
    </span>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'active' : undefined}
          aria-pressed={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; icon?: LucideIcon }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={item.id === value}
          className={item.id === value ? 'active' : undefined}
          onClick={() => onChange(item.id)}
        >
          {item.icon ? <item.icon size={14} aria-hidden /> : null}
          {item.label}
        </button>
      ))}
    </div>
  );
}

const STEPS = ['需求输入', '大纲确认', 'PPT 编辑'] as const;

export function Stepper({ current }: { current: 1 | 2 | 3 }) {
  return (
    <nav className="stepper" aria-label="流程步骤">
      {STEPS.map((label, index) => {
        const step = (index + 1) as 1 | 2 | 3;
        const state = step === current ? 'current' : step < current ? 'done' : '';
        return (
          <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {index > 0 ? <span className="step-line" aria-hidden /> : null}
            <span className={`step ${state}`.trim()} aria-current={step === current ? 'step' : undefined}>
              <span className="step-index" aria-hidden>
                {step < current ? <Check size={12} /> : step}
              </span>
              <span className="step-label">{label}</span>
            </span>
          </span>
        );
      })}
    </nav>
  );
}

export function Banner({
  tone = 'error',
  children,
  onDismiss,
}: {
  tone?: 'error' | 'warn' | 'ok';
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div className={`banner banner-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onDismiss ? (
        <button type="button" className="icon-btn" aria-label="关闭提示" onClick={onDismiss}>
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <Icon size={22} aria-hidden />
      <strong>{title}</strong>
      {children ? <span>{children}</span> : null}
    </div>
  );
}
