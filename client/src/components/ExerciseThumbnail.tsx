import React, { useState } from 'react';
import { getVerifiedExerciseThumbnail } from '../services/exerciseMedia';
import { MuscleBadge } from './MuscleBadge';

interface ExerciseThumbnailProps {
  exerciseName: string;
  muscleGroup?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ExerciseThumbnail: React.FC<ExerciseThumbnailProps> = ({
  exerciseName,
  muscleGroup = 'Other',
  size = 'md',
}) => {
  const src = getVerifiedExerciseThumbnail(exerciseName);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <MuscleBadge muscleGroup={muscleGroup} size={size} />;
  }

  const dim =
    size === 'sm' ? 'w-9 h-9 rounded-xl' : size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-xl';

  return (
    <div
      className={`${dim} shrink-0 overflow-hidden border bg-[#1C1C1E] flex items-center justify-center`}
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
