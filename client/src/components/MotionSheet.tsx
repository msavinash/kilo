import React, { useEffect, useRef, useState } from 'react';

/**
 * Preserves the last non-null value during an exit animation so modals/pages
 * slide smoothly off-screen instead of vanishing in 0ms on unmount.
 */
export function useAnimatedPresence<T>(
  item: T | null,
  exitDurationMs = 190
): { renderedItem: T | null; isClosing: boolean } {
  const [cached, setCached] = useState<T | null>(item);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (item !== null) {
      setCached(item);
      setIsClosing(false);
      return;
    }
    if (cached !== null) {
      setIsClosing(true);
      const timer = window.setTimeout(() => {
        setCached(null);
        setIsClosing(false);
      }, exitDurationMs);
      return () => window.clearTimeout(timer);
    }
  }, [item, exitDurationMs]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    renderedItem: item ?? cached,
    isClosing: item === null && cached !== null && isClosing,
  };
}

interface SlidePageProps {
  isClosing?: boolean;
  onClose: () => void;
  zClass?: string;
  enableEdgeSwipe?: boolean;
  children: React.ReactNode;
}

/**
 * Native iOS/Android stack push/pop screen container with 120fps GPU slide-over
 * AND interactive left-edge thumb drag-to-go-back.
 */
export const SlidePage: React.FC<SlidePageProps> = ({
  isClosing = false,
  onClose,
  zClass = 'z-50',
  enableEdgeSwipe = true,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    lockedAxis: 'x' | 'y' | null;
    startX: number;
    startY: number;
    startTime: number;
    currentDx: number;
  }>({
    active: false,
    lockedAxis: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    currentDx: 0,
  });

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!enableEdgeSwipe || isClosing || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input[type="range"], [data-no-edge-swipe="true"]')) return;

    const touch = e.touches[0];
    // Trigger only from left 24px bezel edge so inner vertical touch-scrolling is never intercepted
    const rect = panelRef.current?.getBoundingClientRect();
    const relX = rect ? touch.clientX - rect.left : touch.clientX;
    if (relX > 24) return;

    dragRef.current = {
      active: true,
      lockedAxis: null,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
      currentDx: 0,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - d.startX;
    const dy = touch.clientY - d.startY;

    if (!d.lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      d.lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.2 && dx > 0 ? 'x' : 'y';
    }

    if (d.lockedAxis !== 'x') {
      d.active = false;
      return;
    }

    const clamped = Math.max(0, dx);
    d.currentDx = clamped;
    const panel = panelRef.current;
    if (panel) {
      panel.style.animation = 'none';
      panel.style.transition = 'none';
      panel.style.transform = `translate3d(${clamped}px, 0, 0)`;
    }
    if (backdropRef.current) {
      const width = panel?.offsetWidth || 390;
      const progress = Math.min(1, clamped / width);
      backdropRef.current.style.opacity = String(Math.max(0, 1 - progress));
    }
  };

  const handleTouchEnd = () => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    if (d.lockedAxis !== 'x') return;

    const panel = panelRef.current;
    const width = panel?.offsetWidth || 390;
    const elapsed = Math.max(1, performance.now() - d.startTime);
    const velocity = d.currentDx / elapsed; // px/ms

    if (d.currentDx > width * 0.28 || velocity > 0.55) {
      if (panel) {
        panel.style.transition = 'transform 170ms cubic-bezier(0.22, 1, 0.36, 1)';
        panel.style.transform = 'translate3d(100%, 0, 0)';
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'opacity 170ms ease-out';
        backdropRef.current.style.opacity = '0';
      }
      window.setTimeout(onClose, 165);
    } else {
      if (panel) {
        panel.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
        panel.style.transform = 'translate3d(0, 0, 0)';
        window.setTimeout(() => {
          if (panelRef.current) {
            panelRef.current.style.transition = '';
            panelRef.current.style.transform = '';
          }
        }, 185);
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'opacity 180ms ease-out';
        backdropRef.current.style.opacity = '1';
      }
    }
  };

  return (
    <div
      className={`fixed inset-0 ${zClass} flex justify-center ${
        isClosing ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      <div
        ref={backdropRef}
        onClick={onClose}
        className={`fixed inset-0 bg-black/55 ${isClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'}`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`relative w-full max-w-md h-full max-h-full overflow-hidden flex flex-col shadow-2xl ${
          isClosing ? 'animate-slide-out-right' : 'animate-slide-in-right'
        }`}
        style={{ backgroundColor: 'var(--bg-primary)' }}
      >
        {children}
      </div>
    </div>
  );
};

interface FullScreenSheetProps {
  isClosing?: boolean;
  zClass?: string;
  children: React.ReactNode;
}

/**
 * Full-screen vertical spring modal (for Active Workout, Routine Editor, Picker, CSV Importer).
 */
export const FullScreenSheet: React.FC<FullScreenSheetProps> = ({
  isClosing = false,
  zClass = 'z-50',
  children,
}) => {
  return (
    <div
      className={`fixed inset-0 ${zClass} flex justify-center ${
        isClosing ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      <div
        className={`fixed inset-0 bg-black/55 ${isClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'}`}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative w-full max-w-md h-full max-h-full overflow-hidden flex flex-col shadow-2xl ${
          isClosing ? 'animate-slide-out-down' : 'animate-slide-in-up'
        }`}
        style={{ backgroundColor: 'var(--bg-primary)' }}
      >
        {children}
      </div>
    </div>
  );
};

interface BottomDrawerProps {
  open: boolean;
  onClose: () => void;
  zClass?: string;
  children: React.ReactNode;
}

/**
 * Animated bottom action sheet with backdrop fade & grabber pill.
 */
export const BottomDrawer: React.FC<BottomDrawerProps> = ({
  open,
  onClose,
  zClass = 'z-50',
  children,
}) => {
  const { renderedItem, isClosing } = useAnimatedPresence(open ? true : null, 185);
  if (!renderedItem) return null;

  return (
    <div
      className={`fixed inset-0 ${zClass} flex items-end justify-center ${
        isClosing ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      onClick={onClose}
    >
      <div
        className={`fixed inset-0 bg-black/65 ${isClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'}`}
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md rounded-t-2xl p-4 pb-safe border-t shadow-2xl ${
          isClosing ? 'animate-slide-out-down' : 'animate-slide-in-up'
        }`}
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="w-9 h-1 rounded-full bg-white/20 mx-auto mb-3" />
        {children}
      </div>
    </div>
  );
};
