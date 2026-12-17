import React, { useState } from 'react';
import { getBiomechanicsPosterUrl } from '../services/biomechanicsData';
import { MuscleBadge } from './MuscleBadge';

interface ExerciseThumbnailProps {
  exerciseName: string;
  muscleGroup?: string;
  isCustom?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const ExerciseThumbnail: React.FC<ExerciseThumbnailProps> = ({
  exerciseName,
  muscleGroup = 'Other',
  isCustom = false,
  size = 'md',
}) => {
  const src = getBiomechanicsPosterUrl(exerciseName, muscleGroup, isCustom);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return <MuscleBadge muscleGroup={muscleGroup} size={size} />;
  }

  const dim =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl p-0.5'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl p-1'
        : 'w-11 h-11 rounded-xl p-0.5';

  return (
    <div
      className={`${dim} shrink-0 overflow-hidden bg-white border border-slate-200/90 shadow-xs flex items-center justify-center`}
    >
      <img
        src={src}
        alt={exerciseName}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
        className="w-full h-full object-contain bg-white"
      />
    </div>
  );
};
