export interface TourStep {
  id: string;
  target: string | null; // data-tour attribute value, or null for centered modal
  fallbackTarget?: string;
  title: string;
  description: string;
  actionPrompt?: string;
  waitForAction?: boolean;
  nextLabel?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    target: null,
    title: 'Welcome to KILO',
    description:
      'Your precision personal strength ledger — 100% offline on your phone with zero servers, zero social feeds, and instant AI sync. Take this 60-second interactive tour to try every feature.',
    nextLabel: 'Start Tour',
  },
  {
    id: 'start-workout',
    target: 'start-empty-workout',
    title: 'Start a Workout',
    description:
      'Kick off a session anytime with an empty workout, or pick one of your saved Push / Pull / Legs routines below.',
    actionPrompt: '👆 Tap "+ Start Empty Workout" to continue',
    waitForAction: true,
    nextLabel: 'Skip',
  },
  {
    id: 'add-exercise',
    target: 'add-exercise-btn',
    title: 'Add an Exercise',
    description:
      'Browse 171 built-in exercises with biomechanics & muscle maps (or create custom ones) filtered by muscle group and equipment. Multi-select to build your session fast.',
    actionPrompt: '👆 Tap "+ Add Exercise" and pick a movement (or tap Next)',
    waitForAction: true,
    nextLabel: 'Next',
  },
  {
    id: 'complete-set',
    target: 'first-set-check',
    fallbackTarget: 'sets-table',
    title: 'Log & Complete a Set',
    description:
      'Tap the SET badge to mark Warmup (W), Failure (F), or Drop (D) sets, tap PREVIOUS to copy last session, then tap ✓ to complete a set and auto-detect PRs.',
    actionPrompt: '👆 Tap the ✓ button on a set to continue',
    waitForAction: true,
    nextLabel: 'Next',
  },
  {
    id: 'rest-timer',
    target: 'rest-timer-bar',
    fallbackTarget: 'metrics-strip',
    title: 'Rest Timer & Live Stats',
    description:
      'Checking off a set automatically starts your rest timer (-15s, +15s, Skip, chime at 0:00) while the top strip tracks live Duration, Volume, and Sets.',
    nextLabel: 'Next',
  },
  {
    id: 'finish-workout',
    target: 'finish-workout-btn',
    title: 'Finish or Minimize',
    description:
      'Tap Finish to save your workout & PRs (and optionally update your routine), or tap the top-left chevron to minimize the workout into a persistent banner.',
    nextLabel: 'Next',
  },
  {
    id: 'history-progress',
    target: 'nav-history',
    fallbackTarget: 'nav-exercises',
    title: 'History & Progress Charts',
    description:
      'All saved workouts live in History, and tapping any movement in Exercises shows your Heaviest Weight, Estimated 1RM, and Best Set Volume charts.',
    nextLabel: 'Next',
  },
  {
    id: 'ai-sync',
    target: 'ai-sync-card',
    title: 'Connect to Gemini & AI Agents',
    description:
      'Sync workouts, routines & PRs to your own Google Drive sheet with zero hosting so Gemini, Claude, or ChatGPT can coach you — or use 1-tap Copy AI Summary anytime!',
    nextLabel: 'Done! Start Lifting',
  },
];
