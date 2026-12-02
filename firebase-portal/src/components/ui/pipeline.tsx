import { useState } from 'react';
import { cn } from '../../lib/utils';

export interface PipelineStep {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  detail: string;
  durationBadge: string;
  icon: string;
}

interface PipelineProps {
  steps: PipelineStep[];
  title?: string;
  subtitle?: string;
  className?: string;
  onStepAction?: (step: PipelineStep) => void;
  actionLabel?: string;
}

export function Pipeline({
  steps,
  title = 'How Your Pilgrimage Flows',
  subtitle = 'Step-by-step execution from Ayesha Manzil Karachi desk to Haram check-in. Click any stage to inspect.',
  className,
  onStepAction,
  actionLabel,
}: PipelineProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeStep = steps[activeIndex] ?? steps[0];

  return (
    <div
      data-testid="pilgrimage-pipeline"
      className={cn(
        'rounded-2xl bg-surface-container-lowest border border-surface-container-high p-space-lg lg:p-space-xl shadow-sm',
        className
      )}
    >
      <div className="mb-space-lg">
        <span className="font-label-sm text-secondary uppercase tracking-widest font-semibold">
          Pilgrimage Execution Pipeline
        </span>
        <h3 className="font-headline-sm text-on-surface font-bold mt-1">{title}</h3>
        <p className="font-body-md text-on-surface-variant text-sm mt-0.5">{subtitle}</p>
      </div>

      {/* Progress Track */}
      <div className="hidden md:block relative h-1 rounded-full bg-slate-100 mb-5 overflow-hidden">
        <div
          className="h-full bg-secondary rounded-full transition-all duration-300"
          style={{
            width: steps.length > 1 ? `${((activeIndex + 1) / steps.length) * 100}%` : '100%',
          }}
        />
      </div>

      {/* Connected Node Graph */}
      <div className="relative grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 lg:gap-4 items-stretch">
        {steps.map((step, index) => {
          const isActive = index === activeIndex;
          const isCompleted = index < activeIndex;
          const hasNext = index < steps.length - 1;

          return (
            <div key={step.id} className="relative flex flex-col min-w-0">
              <button
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-pressed={isActive}
                className={cn(
                  'relative z-10 text-left h-full p-4 rounded-xl border transition-colors duration-150 flex flex-col justify-between gap-2.5 cursor-pointer',
                  isActive
                    ? 'bg-[#142454] text-white border-[#142454] shadow-md'
                    : isCompleted
                      ? 'bg-emerald-50/40 text-slate-900 border-emerald-700/25 hover:border-secondary'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0',
                      isActive
                        ? 'bg-secondary text-white'
                        : isCompleted
                          ? 'bg-emerald-50 text-secondary'
                          : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {isCompleted ? 'check' : step.icon}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'font-label-sm tabular-nums text-[12px] font-bold',
                      isActive ? 'text-emerald-300' : 'text-slate-400'
                    )}
                  >
                    {step.code}
                  </span>
                </div>

                <div>
                  <div className="font-title-lg text-[15px] font-bold leading-snug">
                    {step.title}
                  </div>
                  <div
                    className={cn(
                      'text-[12px] mt-0.5',
                      isActive ? 'text-slate-300' : 'text-slate-500'
                    )}
                  >
                    {step.subtitle}
                  </div>
                </div>

                <div
                  className={cn(
                    'text-[11px] font-semibold tabular-nums pt-1.5 border-t',
                    isActive
                      ? 'text-emerald-300 border-white/15'
                      : 'text-secondary border-slate-100'
                  )}
                >
                  {step.durationBadge}
                </div>
              </button>

              {hasNext && (
                <div
                  aria-hidden="true"
                  className="hidden md:flex items-center absolute -right-4 top-1/2 -translate-y-1/2 w-4 h-1 z-0"
                >
                  <div
                    className={cn(
                      'w-full h-[2px] rounded-full transition-colors',
                      isCompleted || isActive ? 'bg-secondary/50' : 'bg-slate-200'
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Stage Detail Strip */}
      {activeStep && (
        <div className="mt-space-md min-h-[76px] p-space-md rounded-xl bg-surface-container-low border border-surface-container flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[19px]">{activeStep.icon}</span>
            </span>
            <div className="min-w-0">
              <div className="font-label-sm text-secondary font-semibold tabular-nums">
                Stage {activeStep.code} · {activeStep.durationBadge}
              </div>
              <p className="font-body-md text-on-surface text-sm">{activeStep.detail}</p>
            </div>
          </div>

          {onStepAction && actionLabel && (
            <button
              type="button"
              onClick={() => onStepAction(activeStep)}
              className="px-4 py-2 rounded-lg bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
