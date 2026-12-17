import { useEffect, useRef } from 'react';

interface BackSlot {
  id: number;
  count: number;
  onBackRef: { current: () => void };
}

let nextSlotId = 1;
const activeSlots: BackSlot[] = [];
let pushedBrowserDepth = 0;
let ignoredPopEvents = 0;
let reconcileTimer: number | null = null;
let listenerAttached = false;

function getDesiredDepth(): number {
  let total = 0;
  for (const s of activeSlots) {
    total += s.count;
  }
  return total;
}

function scheduleReconcile(): void {
  if (typeof window === 'undefined' || reconcileTimer !== null) return;
  // Run in macrotask after React commits all state updates & useEffect cleanups
  reconcileTimer = window.setTimeout(() => {
    reconcileTimer = null;
    const desired = getDesiredDepth();

    if (desired > pushedBrowserDepth) {
      while (pushedBrowserDepth < desired) {
        pushedBrowserDepth += 1;
        window.history.pushState({ __appNavDepth: pushedBrowserDepth }, '');
      }
    } else if (desired < pushedBrowserDepth) {
      const delta = pushedBrowserDepth - desired;
      pushedBrowserDepth = desired;
      ignoredPopEvents += 1;
      window.history.go(-delta);
    }
  }, 0);
}

function ensurePopStateListener(): void {
  if (typeof window === 'undefined' || listenerAttached) return;
  listenerAttached = true;

  window.addEventListener('popstate', () => {
    if (ignoredPopEvents > 0) {
      ignoredPopEvents -= 1;
      return;
    }

    if (activeSlots.length === 0) {
      pushedBrowserDepth = 0;
      return;
    }

    pushedBrowserDepth = Math.max(0, pushedBrowserDepth - 1);

    // Pop the most recently opened active view/modal/tab (LIFO)
    // Optimistically decrement slot.count so rapid back-to-back Back presses
    // immediately cascade to the next layer without waiting for a React render cycle.
    for (let i = activeSlots.length - 1; i >= 0; i -= 1) {
      const slot = activeSlots[i];
      if (slot.count > 0) {
        slot.count -= 1;
        slot.onBackRef.current();
        break;
      }
    }

    scheduleReconcile();
  });
}

/**
 * Syncs tabs, full-screen views, and modal sheets with the browser History API
 * so mobile swipe-back / hardware Back navigates to the previous in-app screen
 * instead of closing the PWA.
 */
export function useBackHandler(activeOrDepth: boolean | number, onBack: () => void): void {
  const count =
    typeof activeOrDepth === 'boolean'
      ? activeOrDepth
        ? 1
        : 0
      : Math.max(0, Math.floor(activeOrDepth));
  const isActive = count > 0;

  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  const slotRef = useRef<BackSlot | null>(null);

  useEffect(() => {
    if (!isActive) return;
    ensurePopStateListener();

    const slot: BackSlot = {
      id: nextSlotId++,
      count,
      onBackRef,
    };
    slotRef.current = slot;
    activeSlots.push(slot);
    scheduleReconcile();

    return () => {
      slotRef.current = null;
      const idx = activeSlots.findIndex((s) => s.id === slot.id);
      if (idx !== -1) {
        activeSlots.splice(idx, 1);
      }
      scheduleReconcile();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  useEffect(() => {
    if (slotRef.current && slotRef.current.count !== count) {
      slotRef.current.count = count;
      scheduleReconcile();
    }
  }, [count]);
}
