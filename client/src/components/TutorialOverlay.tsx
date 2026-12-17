import React, { useEffect, useLayoutEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { TOUR_STEPS } from '../tour/steps';

interface TutorialOverlayProps {
  stepIndex: number;
  onNext: () => void;
  onBack: () => void;
  onExit: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  stepIndex,
  onNext,
  onBack,
  onExit,
}) => {
  const step = TOUR_STEPS[stepIndex];
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);

  const findTargetEl = (): HTMLElement | null => {
    if (!step?.target) return null;
    const primary = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    if (primary) return primary;
    if (step.fallbackTarget) {
      return document.querySelector(`[data-tour="${step.fallbackTarget}"]`) as HTMLElement | null;
    }
    return null;
  };

  // Auto-scroll target into view when step changes
  useEffect(() => {
    if (!step?.target) {
      setRect(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const el = findTargetEl();
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }, 80);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex, step?.target, step?.fallbackTarget]);

  // Dynamically measure target rect
  useLayoutEffect(() => {
    if (!step) return;

    const measure = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      const el = findTargetEl();
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        setRect(null);
        return;
      }
      const top = Math.max(4, r.top - PAD);
      const left = Math.max(4, r.left - PAD);
      const right = Math.min(window.innerWidth - 4, r.right + PAD);
      const bottom = Math.min(window.innerHeight - 4, r.bottom + PAD);
      setRect({
        top,
        left,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top),
      });
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    const intervalId = window.setInterval(measure, 250);

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    const observer = new MutationObserver(measure);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });

    let resizeObs: ResizeObserver | null = null;
    const el = findTargetEl();
    if (el && typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(measure);
      resizeObs.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      observer.disconnect();
      resizeObs?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex, step?.target, step?.fallbackTarget]);

  if (!step) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const progressPct = ((stepIndex + 1) / TOUR_STEPS.length) * 100;

  // Smart tooltip positioning so it never covers the highlighted element
  const estCardHeight = 230;
  let tooltipStyle: React.CSSProperties;

  if (!rect) {
    tooltipStyle = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: 'min(366px, calc(100vw - 24px))',
    };
  } else {
    const spaceBelow = vh - (rect.top + rect.height);
    const spaceAbove = rect.top;
    let topPos: number;

    if (spaceBelow >= estCardHeight + 16) {
      topPos = rect.top + rect.height + 12;
    } else if (spaceAbove >= estCardHeight + 16) {
      topPos = Math.max(12, rect.top - estCardHeight - 12);
    } else if (spaceBelow >= spaceAbove) {
      topPos = Math.min(vh - estCardHeight - 12, rect.top + rect.height + 10);
    } else {
      topPos = 12;
    }

    tooltipStyle = {
      position: 'fixed',
      top: `${Math.max(12, topPos)}px`,
      left: '50%',
      transform: 'translateX(-50%)',
      width: 'min(366px, calc(100vw - 24px))',
    };
  }

  return (
    <div
      className="fixed inset-0 z-[70] pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label="Interactive Tutorial"
    >
      {/* Backdrop: 4-panel cutout when targeting an element so clicks pass ONLY to the target */}
      {rect ? (
        <>
          {/* Top */}
          <div
            className="fixed left-0 right-0 top-0 pointer-events-auto"
            style={{ height: `${rect.top}px`, backgroundColor: 'rgba(0, 0, 0, 0.72)' }}
          />
          {/* Bottom */}
          <div
            className="fixed left-0 right-0 bottom-0 pointer-events-auto"
            style={{
              top: `${rect.top + rect.height}px`,
              backgroundColor: 'rgba(0, 0, 0, 0.72)',
            }}
          />
          {/* Left */}
          <div
            className="fixed left-0 pointer-events-auto"
            style={{
              top: `${rect.top}px`,
              height: `${rect.height}px`,
              width: `${rect.left}px`,
              backgroundColor: 'rgba(0, 0, 0, 0.72)',
            }}
          />
          {/* Right */}
          <div
            className="fixed right-0 pointer-events-auto"
            style={{
              top: `${rect.top}px`,
              height: `${rect.height}px`,
              left: `${rect.left + rect.width}px`,
              width: `${Math.max(0, vw - (rect.left + rect.width))}px`,
              backgroundColor: 'rgba(0, 0, 0, 0.72)',
            }}
          />
          {/* Pulsing KILO calibrated orange highlight ring */}
          <div
            className="fixed rounded-2xl pointer-events-none spotlight-ring transition-all duration-200"
            style={{
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 pointer-events-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.76)' }}
        />
      )}

      {/* Tooltip Card */}
      <div
        style={{
          ...tooltipStyle,
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
        className="pointer-events-auto rounded-2xl border p-4 shadow-2xl space-y-3"
      >
        {/* Top Row: Step counter + Exit button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#DC5A24]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Step {stepIndex + 1} of {TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onExit}
            data-tour-exit="true"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-secondary)' }}
            aria-label="Exit Tutorial"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-input)' }}>
          <div
            className="h-full bg-[#C2410C] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Body */}
        <div className="space-y-1.5">
          <h3 className="text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {step.title}
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {step.description}
          </p>
        </div>

        {/* Action Prompt Pill */}
        {step.actionPrompt && (
          <div className="px-3 py-2 rounded-xl bg-[#C2410C]/18 text-[#DC5A24] text-xs font-semibold">
            {step.actionPrompt}
          </div>
        )}

        {/* Navigation Controls */}
        <div className="flex items-center justify-between gap-2 pt-1">
          {!isFirst ? (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onExit}
              className="px-3 py-2 rounded-xl text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Not now
            </button>
          )}

          <button
            type="button"
            onClick={onNext}
            className="px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-[#A9380A] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
          >
            <span>{step.nextLabel || (isLast ? 'Done! Start Lifting' : 'Next')}</span>
            {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
