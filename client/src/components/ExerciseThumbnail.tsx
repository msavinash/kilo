import React, { useState } from 'react';
import { getBiomechanicsPosterUrl, warmExerciseVideo } from '../services/biomechanicsData';
import { MuscleBadge } from './MuscleBadge';

interface ExerciseThumbnailProps {
  exerciseName: string;
  muscleGroup?: string;
  isCustom?: boolean;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'circle' | 'rounded';
}

export const ExerciseThumbnail: React.FC<ExerciseThumbnailProps> = ({
  exerciseName,
  muscleGroup = 'Other',
  isCustom = false,
  size = 'md',
  shape = 'circle',
}) => {
  const src = getBiomechanicsPosterUrl(exerciseName, muscleGroup, isCustom);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return <MuscleBadge muscleGroup={muscleGroup} size={size} />;
  }

  const radius = shape === 'circle' ? 'rounded-full' : size === 'lg' ? 'rounded-2xl' : 'rounded-xl';
  const dim =
    size === 'sm'
      ? `w-9 h-9 ${radius} p-1`
      : size === 'lg'
        ? `w-14 h-14 ${radius} p-1.5`
        : `w-11 h-11 ${radius} p-1`;

  return (
    <div
      onPointerDown={() => warmExerciseVideo(exerciseName, muscleGroup)}
      onMouseEnter={() => warmExerciseVideo(exerciseName, muscleGroup)}
      className={`${dim} shrink-0 overflow-hidden bg-white border border-slate-200/80 shadow-xs flex items-center justify-center select-none`}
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
