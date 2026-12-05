import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  MinusCircle,
  X,
} from 'lucide-react';
import { DEMO_NOTICE_TEXT } from '../../data/seedData';

export type SemanticTone = 'nominal' | 'warning' | 'critical' | 'neutral' | 'accent';

interface StatusIndicatorProps {
  tone: SemanticTone;
  label: string;
  detail?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ tone, label, detail }) => {
  const toneConfig: Record<SemanticTone, { color: string; Icon: React.FC<{ className?: string }> }> = {
    nominal: { color: 'text-emerald-800', Icon: CheckCircle2 },
    warning: { color: 'text-[#B4820A]', Icon: Clock },
    critical: { color: 'text-red-700', Icon: AlertCircle },
    neutral: { color: 'text-slate-600', Icon: MinusCircle },
    accent: { color: 'text-[#1D63ED]', Icon: AlertTriangle },
  };

  const { color, Icon } = toneConfig[tone];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      {detail && <span className="text-slate-400 font-normal">· {detail}</span>}
    </span>
  );
};

interface InfoTooltipProps {
  text: string;
  label?: string;
  light?: boolean;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  text,
  label = 'Más información',
  light = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={`inline-flex items-center justify-center w-5 h-5 rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D63ED] ${
          light
            ? 'text-slate-300 hover:text-[#D4A017] hover:bg-white/10'
            : 'text-slate-400 hover:text-[#1D63ED] hover:bg-[#EBF2FE]'
        }`}
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <span
          role="tooltip"
          className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-50 w-60 max-w-[75vw] p-2.5 text-xs font-normal leading-relaxed text-white bg-[#0A192F] border border-[#1D63ED]/40 rounded-lg shadow-lg pointer-events-none"
        >
          {text}
        </span>
      )}
    </span>
  );
};

export const DemoBanner: React.FC = () => (
  <div
    role="note"
    className="bg-[#FEF9E7] border border-[#E5C158] rounded-xl px-4 py-2.5 flex items-start sm:items-center gap-2.5 text-xs text-[#6B4E06]"
  >
    <Info className="w-4 h-4 text-[#B4820A] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
    <p className="font-medium leading-relaxed">{DEMO_NOTICE_TEXT}</p>
  </div>
);

interface KpiCardProps {
  label: string;
  value: string;
  sublabel: string;
  tooltip?: string;
  onClick?: () => void;
  tone?: 'default' | 'warning' | 'critical' | 'nominal';
  featured?: boolean;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  sublabel,
  tooltip,
  onClick,
  tone = 'default',
  featured = false,
}) => {
  if (featured) {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={`relative overflow-hidden w-full text-left bg-gradient-to-br from-[#0A192F] via-[#13294B] to-[#4A081D] text-white border border-[#881337]/45 rounded-xl p-5 transition-opacity ${
          onClick
            ? 'hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D63ED] cursor-pointer'
            : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-8 -right-8 w-28 h-28 rounded-full bg-[#881337]/45 blur-2xl"
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-300">{label}</p>
          {tooltip && <InfoTooltip text={tooltip} label={`Información sobre ${label}`} light />}
        </div>
        <p className="relative z-10 mt-2 text-2xl font-semibold tracking-tight font-mono tabular-nums text-white">
          {value}
        </p>
        <p className="relative z-10 mt-1.5 text-xs text-[#EAB308] truncate">{sublabel}</p>
      </div>
    );
  }

  const valueTone =
    tone === 'critical'
      ? 'text-red-700'
      : tone === 'warning'
        ? 'text-[#B4820A]'
        : tone === 'nominal'
          ? 'text-emerald-800'
          : 'text-[#0A192F]';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`w-full text-left bg-white border border-[#DCE3EE] rounded-xl p-5 transition-colors ${
        onClick
          ? 'hover:border-[#1D63ED]/50 hover:bg-[#FAFBFD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D63ED] cursor-pointer'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {tooltip && <InfoTooltip text={tooltip} label={`Información sobre ${label}`} />}
      </div>
      <p className={`mt-2 text-2xl font-semibold tracking-tight font-mono tabular-nums ${valueTone}`}>
        {value}
      </p>
      <p className="mt-1.5 text-xs text-slate-500 truncate">{sublabel}</p>
    </div>
  );
};

interface SegmentedFilterProps<T extends string> {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedFilter<T extends string>({
  options,
  value,
  onChange,
}: SegmentedFilterProps<T>) {
  return (
    <div
      className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EBF0F7] border border-[#DCE3EE] rounded-lg"
      role="tablist"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D63ED] ${
              active
                ? 'bg-white text-[#0A192F] shadow-xs'
                : 'text-slate-600 hover:text-[#0A192F]'
            }`}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`ml-1.5 font-mono tabular-nums ${
                  active ? 'text-[#1D63ED] font-semibold' : 'text-slate-400'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}) => (
  <div className="bg-white border border-[#DCE3EE] rounded-xl px-6 py-12 text-center">
    <div className="mx-auto w-10 h-10 rounded-lg bg-[#EBF2FE] text-[#1D63ED] flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-[#0A192F]">{title}</h3>
    <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-xl',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#061020]/55 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative w-full ${maxWidth} bg-white border border-[#DCE3EE] rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="h-[3px] w-full bg-gradient-to-r from-[#0A192F] via-[#881337] to-[#D4A017] shrink-0" />
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#DCE3EE]">
          <div>
            <h2 id="modal-title" className="text-base font-semibold text-[#0A192F]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 text-slate-400 hover:text-[#0A192F] hover:bg-[#F4F6FA] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

interface SlideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const SlideDrawer: React.FC<SlideDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#061020]/45" role="dialog" aria-modal="true">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-lg bg-white border-l border-[#DCE3EE] h-full flex flex-col shadow-2xl">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#0A192F] via-[#881337] to-[#D4A017] shrink-0" />
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#DCE3EE]">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#0A192F] truncate">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de detalle"
            className="p-1.5 text-slate-400 hover:text-[#0A192F] hover:bg-[#F4F6FA] rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};
