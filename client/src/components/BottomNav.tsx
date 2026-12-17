import React from 'react';
import { Dumbbell, Clock, BarChart2, SlidersHorizontal, ChevronUp, Timer } from 'lucide-react';
import { formatDurationClock } from '../utils';

export type TabId = 'workout' | 'history' | 'exercises' | 'settings';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  minimizedWorkout: {
    title: string;
    elapsedSeconds: number;
    restRemainingSeconds: number;
  } | null;
  onResumeWorkout: () => void;
}

const TABS: { id: TabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'workout', label: 'Workout', icon: Dumbbell },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'exercises', label: 'Exercises', icon: BarChart2 },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  minimizedWorkout,
  onResumeWorkout,
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 max-w-md mx-auto">
      {minimizedWorkout && (
        <button
          type="button"
          onClick={onResumeWorkout}
          className="w-full flex items-center justify-between px-4 py-2.5 border-t transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#30D158] animate-pulse shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {minimizedWorkout.title || 'Workout in Progress'}
              </div>
              <div className="flex items-center gap-2 text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                <span>{formatDurationClock(minimizedWorkout.elapsedSeconds)}</span>
                {minimizedWorkout.restRemainingSeconds > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#DC5A24] font-semibold">
                    <Timer className="w-3 h-3" />
                    {formatDurationClock(minimizedWorkout.restRemainingSeconds)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs font-semibold text-[#DC5A24] shrink-0">
            <span>Resume</span>
            <ChevronUp className="w-4 h-4" />
          </div>
        </button>
      )}

      <nav
        className="grid grid-cols-4 border-t pb-safe"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              data-tour={`nav-${id}`}
              onClick={() => onSelectTab(id)}
              className="flex flex-col items-center justify-center py-2 gap-0.5 transition-colors"
              style={{
                color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
