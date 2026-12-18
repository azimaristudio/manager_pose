import React from 'react';

/**
 * Shared editorial page header with standardized vertical accent bar,
 * serif title, subtitle, and optional right-side action/KPI slot.
 */
export default function PageHeader({
  title,
  subtitle,
  children,
  headerClassName = 'flex flex-col sm:flex-row sm:items-center justify-between gap-4',
}) {
  return (
    <header className={headerClassName}>
      <div className="flex items-stretch gap-3.5 min-w-0">
        <div
          data-page-header-bar="true"
          aria-hidden="true"
          className="w-[3px] self-stretch bg-[#FAFAFA] rounded-full shrink-0"
        />
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F5] leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {children}
    </header>
  );
}
