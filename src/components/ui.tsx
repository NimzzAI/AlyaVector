import React, { useId } from 'react';
import { motion } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons';

export const EASE = [0.22, 1, 0.36, 1] as const;

export function Icon({
  icon,
  className = '',
  fixedWidth = true,
}: {
  icon: IconDefinition;
  className?: string;
  fixedWidth?: boolean;
}) {
  return (
    <FontAwesomeIcon
      icon={icon}
      className={`${fixedWidth ? 'w-[1.1em]' : ''} ${className}`}
      aria-hidden="true"
    />
  );
}

/* ---------------------------------------------------------------- Button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'quiet';
type ButtonSize = 'sm' | 'md';

const BUTTON_BASE =
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'border border-line bg-raised text-ink hover:border-ink-3',
  ghost: 'text-ink-2 hover:bg-sunken hover:text-ink',
  quiet: 'text-ink-2 hover:text-ink',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 rounded-md px-2.5 text-[13px]',
  md: 'h-9 rounded-lg px-3.5 text-[13px]',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconDefinition;
  iconRight?: IconDefinition;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, iconRight, className = '', children, type, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...rest}
    >
      {icon && <Icon icon={icon} className="text-[0.95em]" />}
      {children}
      {iconRight && <Icon icon={iconRight} className="text-[0.85em]" />}
    </button>
  );
});

export function IconButton({
  icon,
  label,
  active = false,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconDefinition;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[13px] transition-colors duration-150 disabled:opacity-40 ${
        active ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-sunken hover:text-ink'
      } ${className}`}
      {...rest}
    >
      <Icon icon={icon} />
    </button>
  );
}

/* ------------------------------------------------------------- Segmented */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = 'md',
  stretch = false,
  layoutKey,
}: {
  value: T;
  options: Array<{ value: T; label: React.ReactNode; title?: string }>;
  onChange: (v: T) => void;
  label: string;
  size?: 'sm' | 'md';
  stretch?: boolean;
  /** unique id so multiple segmented controls animate independently */
  layoutKey: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`relative inline-flex items-center rounded-lg bg-sunken p-0.5 ring-1 ring-line-2 ring-inset ${
        stretch ? 'w-full' : ''
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={`relative z-0 whitespace-nowrap rounded-md font-medium transition-colors duration-150 ${
              size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3 text-[13px]'
            } ${stretch ? 'flex-1' : ''} ${active ? 'text-ink' : 'text-ink-3 hover:text-ink-2'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${layoutKey}`}
                transition={{ type: 'spring', stiffness: 520, damping: 40, mass: 0.8 }}
                className="absolute inset-0 -z-10 rounded-md bg-raised shadow-[0_1px_2px_rgba(10,30,22,0.12),0_0_0_1px_var(--line-2)]"
              />
            )}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- Switch */

export function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        {hint && <span className="mt-0.5 block text-[12px] leading-snug text-ink-3">{hint}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
          checked ? 'bg-accent' : 'bg-line'
        }`}
      >
        <motion.span
          initial={false}
          animate={{ x: checked ? 18 : 2 }}
          transition={{ type: 'spring', stiffness: 700, damping: 38 }}
          className="block h-4 w-4 rounded-full bg-raised shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
        />
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- Slider */

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
}) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-medium text-ink">
          {label}
        </label>
        <output htmlFor={id} className="tnum text-[13px] font-semibold text-ink">
          {format ? format(value) : value}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--fill': `${pct}%` } as React.CSSProperties}
        className="slider mt-1.5"
      />
      {hint && <p className="mt-0.5 text-[12px] text-ink-3">{hint}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- Inputs */

export function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}

const INPUT_CLS =
  'h-9 w-full rounded-lg border border-line bg-raised px-3 text-[13px] text-ink placeholder:text-ink-3 transition-colors duration-150 hover:border-ink-3 focus:border-accent focus:outline-none';

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props;
  return <input {...rest} className={`${INPUT_CLS} ${className}`} />;
}

export function Select({
  className = '',
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...rest} className={`${INPUT_CLS} appearance-none pr-8 ${className}`}>
        {children}
      </select>
      <Icon
        icon={faChevronDown}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[10px] text-ink-3"
      />
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line border-b-2 bg-raised px-1 font-mono text-[11px] text-ink-2">
      {children}
    </kbd>
  );
}

/* ------------------------------------------------------------ Code block */

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Tiny XML highlighter — enough for AM scene files, no dependency. */
export function highlightXml(src: string): string {
  const escaped = escapeHtml(src);
  return escaped
    .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tok-com">$1</span>')
    .replace(
      /(&lt;\/?)([\w:.-]+)([^&]*?)(\/?&gt;)/g,
      (_m, open: string, name: string, attrs: string, close: string) => {
        const a = attrs.replace(
          /([\w:.-]+)=("[^"]*"|'[^']*')/g,
          '<span class="tok-attr">$1</span>=<span class="tok-str">$2</span>'
        );
        return `<span class="tok-tag">${open}${name}</span>${a}<span class="tok-tag">${close}</span>`;
      }
    );
}

export function CodeBlock({
  code,
  language,
  className = '',
  maxHeight,
}: {
  code: string;
  language?: 'xml' | 'plain';
  className?: string;
  maxHeight?: string;
}) {
  return (
    <pre
      style={maxHeight ? { maxHeight } : undefined}
      className={`scroll-thin overflow-auto bg-code p-4 font-mono text-[12.5px] leading-[1.7] text-code-ink ${className}`}
    >
      {language === 'xml' ? (
        <code dangerouslySetInnerHTML={{ __html: highlightXml(code) }} />
      ) : (
        <code>{code}</code>
      )}
    </pre>
  );
}

/* ---------------------------------------------------------- Panel header */

export function PanelHeading({
  children,
  aside,
}: {
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-line-2 px-4">
      <h2 className="text-[13px] font-semibold text-ink">{children}</h2>
      {aside}
    </div>
  );
}
