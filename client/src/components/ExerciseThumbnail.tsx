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
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <MuscleBadge muscleGroup={muscleGroup} size={size} />;
  }

  const dim =
    size === 'sm' ? 'w-9 h-9 rounded-xl' : size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-xl';

  return (
    <div
      className={`${dim} shrink-0 overflow-hidden border bg-[#0D1117] flex items-center justify-center`}
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <img
        src={src}
        alt={exerciseName}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};
