import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}

export function EmptyState({ title, description, actionLabel, onAction, icon }: EmptyStateProps) {
  return (
    <div className="rounded-2xl bg-white border border-dashed border-[#CBD9D4] px-6 py-12 text-center flex flex-col items-center">
      {icon && <div className="mb-3 text-[#00796B]">{icon}</div>}
      <h3 className="font-display text-base sm:text-lg font-semibold text-[#102026]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#52676F] max-w-md leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
