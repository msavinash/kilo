import React from 'react';
import { Dumbbell } from 'lucide-react';

const MUSCLE_COLORS: Record<string, string> = {
  Chest: '#0A84FF',
  Back: '#5E5CE6',
  Shoulders: '#64D2FF',
  Biceps: '#FF9F0A',
  Triceps: '#FF375F',
  Quadriceps: '#30D158',
  Hamstrings: '#32D74B',
  Glutes: '#BF5AF2',
  Calves: '#FFD60A',
  Abs: '#FF6B6B',
  Forearms: '#AC8E68',
  Traps: '#5AC8FA',
  'Full Body': '#0A84FF',
  Cardio: '#FF453A',
};

interface MuscleBadgeProps {
  muscleGroup?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const MuscleBadge: React.FC<MuscleBadgeProps> = ({ muscleGroup = 'Other', size = 'md' }) => {
  const color = MUSCLE_COLORS[muscleGroup] || '#0A84FF';
  const dim =
    size === 'sm' ? 'w-8 h-8 text-[11px]' : size === 'lg' ? 'w-12 h-12 text-sm' : 'w-10 h-10 text-xs';

  const initials = muscleGroup
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`${dim} rounded-full flex items-center justify-center shrink-0 font-bold tracking-tight select-none`}
      style={{
        backgroundColor: `${color}22`,
        color,
        border: `1px solid ${color}44`,
      }}
      title={muscleGroup}
    >
      {initials || <Dumbbell className="w-4 h-4" />}
    </div>
  );
};
