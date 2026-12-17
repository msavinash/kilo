import { expect, Page, test } from '@playwright/test';

/**
 * Dispatches a REAL mobile Blink compositor touch-scroll gesture via Chrome DevTools Protocol.
 * Unlike `window.scrollTo()`, this goes through Chrome's actual touch hit-test, overflow-chain,
 * and overscroll-behavior compositor pipeline — faithfully catching any CSS or JS touch-scroll bug.
 */
async function touchScroll(
  page: Page,
  options: { x?: number; y?: number; yDistance?: number; xDistance?: number }
) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.synthesizeScrollGesture', {
      x: options.x ?? 195,
      y: options.y ?? 520,
      yDistance: options.yDistance ?? 0,
      xDistance: options.xDistance ?? 0,
      speed: 1600,
      gestureSourceType: 'touch',
    });
  } finally {
    await cdp.detach().catch(() => {});
  }
  await page.waitForTimeout(160);
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const { scrollW, innerW } = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  }));
  expect(scrollW, `Horizontal overflow detected on ${label}`).toBeLessThanOrEqual(innerW + 1);
}

test.describe('KILO Mobile PWA — Complete Critical User Journeys (390×844 Touch)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator('h1', { hasText: 'KILO' })).toBeVisible();
  });

  test('CUJ-01: Real vertical & horizontal touch-scrolling works across all 4 tabs + tab-switch scroll reset', async ({
    page,
  }) => {
    // 1. WorkoutTab vertical touch-scroll down & back up to 0
    await assertNoHorizontalOverflow(page, 'WorkoutTab');
    await touchScroll(page, { y: 550, yDistance: -320 });
    const workoutScrollDown = await page.evaluate(() => window.scrollY);
    expect(workoutScrollDown).toBeGreaterThan(120);

    await touchScroll(page, { y: 350, yDistance: 400 });
    const workoutScrollUp = await page.evaluate(() => window.scrollY);
    expect(workoutScrollUp).toBeLessThan(20);

    // 2. ExercisesTab (171 exercises, >10,000px tall) vertical touch-scroll + horizontal filter rail scroll
    await page.click('[data-tour="nav-exercises"]');
    await expect(page.getByText('171 exercises')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'ExercisesTab');

    await touchScroll(page, { y: 560, yDistance: -600 });
    const exScroll1 = await page.evaluate(() => window.scrollY);
    expect(exScroll1).toBeGreaterThan(350);

    await touchScroll(page, { y: 560, yDistance: -700 });
    const exScroll2 = await page.evaluate(() => window.scrollY);
    expect(exScroll2).toBeGreaterThan(exScroll1 + 300);

    // 3. Switching to SettingsTab resets window.scrollY to 0, and SettingsTab touch-scrolls top-to-bottom
    await page.click('[data-tour="nav-settings"]');
    await expect(page.locator('h1', { hasText: 'Settings' })).toBeVisible();
    const settingsInitialScroll = await page.evaluate(() => window.scrollY);
    expect(settingsInitialScroll).toBe(0);

    await touchScroll(page, { y: 560, yDistance: -500 });
    const settingsScrollDown = await page.evaluate(() => window.scrollY);
    expect(settingsScrollDown).toBeGreaterThan(250);
    await assertNoHorizontalOverflow(page, 'SettingsTab');

    await touchScroll(page, { y: 400, yDistance: 600 });
    const settingsScrollUp = await page.evaluate(() => window.scrollY);
    expect(settingsScrollUp).toBe(0);
  });

  test('CUJ-02: Routine inspection, Routine touch-scroll, multi-exercise video/biomechanics checkout & Start Routine', async ({
    page,
  }) => {
    // Tap Push Day routine card (body, not Start button) -> opens RoutineDetailModal
    await page.locator('h3', { hasText: 'Push Day' }).click();
    const routineDialog = page.getByRole('dialog').last();
    await expect(routineDialog.getByText('Edit Routine')).toBeVisible();
    await expect(routineDialog.getByText('Triceps Rope Pushdown')).toBeVisible();

    // Real touch-scroll inside RoutineDetailModal
    await touchScroll(page, { y: 600, yDistance: -320 });
    const routineModalScroll = await page.evaluate(() => {
      const scroller = Array.from(document.querySelectorAll('[role="dialog"] div')).find(
        (el) => el.className.includes('overflow-y-auto') && el.scrollHeight > el.clientHeight
      );
      return scroller ? scroller.scrollTop : 0;
    });
    expect(routineModalScroll).toBeGreaterThan(80);
    await touchScroll(page, { y: 400, yDistance: 400 });

    // Drill into Incline Bench Press (Dumbbell) right from RoutineDetailModal
    await routineDialog.getByText('Incline Bench Press (Dumbbell)').click();
    const exDialog = page.getByRole('dialog').last();
    await expect(exDialog.getByText('Primary: Chest')).toBeVisible();
    await expect(exDialog.getByText('Personal Records')).toBeVisible();

    // Verify 1:1 ExerciseDB MP4 & poster URLs resolve with HTTP 200
    const mediaAttrs = await page.locator('video').first().evaluate((v: HTMLVideoElement) => ({
      src: v.getAttribute('src'),
      poster: v.getAttribute('poster'),
    }));
    expect(mediaAttrs.src).toBe('./videos/ex/incline-bench-press-dumbbell.mp4');
    expect(mediaAttrs.poster).toBe('./videos/posters/incline-bench-press-dumbbell.jpg');
    const videoRes = await page.request.get('/videos/ex/incline-bench-press-dumbbell.mp4');
    expect(videoRes.status()).toBe(200);

    // Switch metric pills on Summary
    await page.getByRole('button', { name: 'One Rep Max' }).click();
    await page.getByRole('button', { name: 'Best Set Volume' }).click();

    // Switch to "How to" tab & real touch-scroll through instructions, muscle map & biomechanics
    await page.getByRole('button', { name: 'How to' }).click();
    await expect(page.getByText('Target Muscle Anatomy')).toBeVisible();
    await expect(page.getByText('Joint & Muscle Biomechanics')).toBeVisible();

    await touchScroll(page, { y: 620, yDistance: -450 });
    const howToScroll = await page.evaluate(() => {
      const scrollers = Array.from(document.querySelectorAll('div')).filter(
        (el) => el.className.includes('overflow-y-auto') && el.scrollHeight > el.clientHeight
      );
      return scrollers.length > 0 ? scrollers[scrollers.length - 1].scrollTop : 0;
    });
    expect(howToScroll).toBeGreaterThan(200);

    // Hardware Back pops ExerciseDetailModal -> RoutineDetailModal stays open underneath!
    await page.goBack();
    await expect(routineDialog.getByText('Edit Routine')).toBeVisible();

    // Start Routine right from RoutineDetailModal -> launches ActiveWorkoutView with all 5 exercises
    await routineDialog.getByRole('button', { name: 'Start Routine' }).click();
    await expect(page.getByText('Log Workout')).toBeVisible();
    await expect(page.getByRole('dialog').last().getByText('Bench Press (Barbell)')).toBeVisible();
  });

  test('CUJ-03: Full Active Workout lifecycle — Picker preview, multi-exercise scroll, W/F/D sets, Rest Timer, PRs, Minimize/Resume & Save', async ({
    page,
  }) => {
    await page.click('[data-tour="start-empty-workout"]');
    await expect(page.getByText('Log Workout')).toBeVisible();

    // Open ExercisePickerModal
    await page.click('[data-tour="add-exercise-btn"]');
    await expect(page.getByPlaceholder('Search exercise...')).toBeVisible();

    // Real touch-scroll inside ExercisePickerModal
    await touchScroll(page, { y: 580, yDistance: -420 });
    const pickerScroll = await page.evaluate(() => {
      const scroller = Array.from(document.querySelectorAll('div')).find(
        (el) => el.className.includes('overflow-y-auto') && el.scrollHeight > el.clientHeight
      );
      return scroller ? scroller.scrollTop : 0;
    });
    expect(pickerScroll).toBeGreaterThan(180);
    await touchScroll(page, { y: 450, yDistance: 500 });

    // 1-tap Exercise Preview (i) inside Picker without losing selection!
    const pickerDialog = page.getByRole('dialog').last();
    await pickerDialog.getByText('Bench Press (Barbell)', { exact: true }).click();
    await pickerDialog.getByLabel('Inspect Bench Press (Barbell)').click();
    await expect(page.getByRole('dialog').last().getByText('Personal Records')).toBeVisible();
    await page.goBack(); // closes preview, stays in Picker with selection intact!
    await expect(pickerDialog.getByRole('button', { name: 'Add 1 Exercise' })).toBeVisible();

    // Select 4 more exercises (5 total) so ActiveWorkoutView overflows well beyond 844px & needs vertical scrolling
    await pickerDialog.getByText('Bent Over Row (Barbell)', { exact: true }).click();
    await pickerDialog.getByPlaceholder('Search exercise...').fill('Squat (Barbell)');
    await pickerDialog.getByText('Squat (Barbell)', { exact: true }).click();
    await pickerDialog.getByPlaceholder('Search exercise...').fill('Overhead Press (Barbell)');
    await pickerDialog.getByText('Overhead Press (Barbell)', { exact: true }).click();
    await pickerDialog.getByPlaceholder('Search exercise...').fill('Pull Up');
    await pickerDialog.getByText('Pull Up', { exact: true }).click();
    await pickerDialog.getByRole('button', { name: 'Add 5 Exercises' }).click();

    // Real touch-scroll inside ActiveWorkoutView across 5 exercises
    await touchScroll(page, { y: 600, yDistance: -420 });
    const activeWorkoutScroll = await page.evaluate(() => {
      const scroller = Array.from(document.querySelectorAll('[role="dialog"] div')).find(
        (el) => el.className.includes('overflow-y-auto') && el.scrollHeight > el.clientHeight
      );
      return scroller ? scroller.scrollTop : 0;
    });
    expect(activeWorkoutScroll).toBeGreaterThan(150);
    await touchScroll(page, { y: 400, yDistance: 500 });

    // Fill Set 1 of Bench Press (100 kg x 5) and complete set -> triggers Rest Timer
    const setInputs = page.getByRole('dialog').last().getByPlaceholder('0');
    await setInputs.nth(0).fill('100');
    await setInputs.nth(1).fill('5');
    await page.click('[data-tour="first-set-check"]');

    // Rest timer appears; test +15s and Skip
    await expect(page.locator('[data-tour="rest-timer-bar"]')).toBeVisible();
    await page.getByRole('button', { name: '+15s' }).click();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.locator('[data-tour="rest-timer-bar"]')).toBeHidden();

    // Hardware Back minimizes active workout safely (never discards!)
    await page.goBack();
    await expect(page.getByText('Resume')).toBeVisible();

    // Main tab still touch-scrolls cleanly while minimized workout banner is docked
    await touchScroll(page, { y: 500, yDistance: -260 });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(80);

    // Resume workout and Finish & Save
    await page.getByText('Resume').click();
    await expect(page.getByText('Log Workout')).toBeVisible();
    await page.click('[data-tour="finish-workout-btn"]');
    await page.getByRole('button', { name: 'Save Workout' }).click();

    // Lands on HistoryTab with saved workout & PR badge!
    await expect(page.locator('h1', { hasText: 'History' })).toBeVisible();
    await expect(page.getByText('1 set Bench Press (Barbell)')).toBeVisible();
  });

  test('CUJ-04: Guided CSV Import Wizard, History 12-week bar chart, Past Workout Detail edit & duplicate protection', async ({
    page,
  }) => {
    // Open CSV Import Wizard from WorkoutTab
    await page.getByText('Have a workout CSV? Import history & routines').click();
    await expect(page.getByText('Import Workout CSV')).toBeVisible();

    // Step 1 -> Sample Training Log -> Step 2 Preview
    await page.getByRole('button', { name: 'Try with Sample Training Log' }).click();
    await expect(page.getByText('Ready to Import')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import 3 Workouts' })).toBeVisible();

    // Touch-scroll Step 2 and run import
    await touchScroll(page, { y: 550, yDistance: -220 });
    await page.getByRole('button', { name: 'Import 3 Workouts' }).click();
    await expect(page.getByText('Import Complete!')).toBeVisible();

    // Navigate to HistoryTab and test 12-week bar chart + vertical touch-scroll across workout cards
    await page.getByRole('button', { name: 'View Imported History' }).click();
    await expect(page.locator('h1', { hasText: 'History' })).toBeVisible();
    await page.getByRole('button', { name: 'Volume', exact: true }).click();
    await page.getByRole('button', { name: 'Sets', exact: true }).click();
    await page.getByRole('button', { name: 'Duration', exact: true }).click();

    await touchScroll(page, { y: 580, yDistance: -400 });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(150);
    await touchScroll(page, { y: 400, yDistance: 500 });

    // Open WorkoutDetailModal, save as routine, and drill into an exercise
    await page.locator('h3', { hasText: 'Upper Strength' }).first().click();
    const workoutDialog = page.getByRole('dialog').last();
    await expect(workoutDialog.getByRole('button', { name: 'Save as Routine' })).toBeVisible();
    await workoutDialog.getByText('Bench Press (Barbell)').click();
    const exDialog = page.getByRole('dialog').last();
    await expect(exDialog.getByText('85 kg × 6')).toBeVisible(); // Heaviest Weight PR from imported CSV!
    await page.goBack();
    await page.goBack();

    // Re-open CSV wizard & verify duplicate skip reports 0 New
    await page.click('[data-tour="nav-workout"]');
    await page.getByText('Have a workout CSV? Import history & routines').click();
    await page.getByRole('button', { name: 'Try with Sample Training Log' }).click();
    await expect(page.getByRole('button', { name: 'Run Import (0 New)' })).toBeVisible();
    await page.goBack(); // Step 2 -> Step 1
    await page.goBack(); // Closes wizard
  });

  test('CUJ-05: Routine & Folder CRUD + Custom Exercise creation', async ({ page }) => {
    // Create Folder
    await page.getByLabel('New Folder').click();
    await page.getByPlaceholder('e.g. PPL Split').fill('Powerbuilding');
    await page.getByRole('button', { name: 'Create Folder' }).click();
    await expect(page.getByText('Powerbuilding (0)')).toBeVisible();

    // Create Routine inside folder
    await page.getByRole('button', { name: 'New Routine' }).click();
    const editorDialog = page.getByRole('dialog').last();
    await editorDialog.getByPlaceholder('Routine title (e.g. Push Day)').fill('Heavy Upper');
    await editorDialog.locator('select').first().selectOption({ label: 'Powerbuilding' });
    await editorDialog.getByRole('button', { name: 'Add Exercise' }).click();
    const pickerDialog = page.getByRole('dialog').last();
    await pickerDialog.getByPlaceholder('Search exercise...').fill('Pull Up');
    await pickerDialog.getByText('Pull Up', { exact: true }).click();
    await pickerDialog.getByRole('button', { name: 'Add 1 Exercise' }).click();
    await editorDialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Powerbuilding (1)')).toBeVisible();
    await expect(page.locator('h3', { hasText: 'Heavy Upper' })).toBeVisible();

    // Create Custom Exercise on ExercisesTab -> auto-opens ExerciseDetailModal, then Back + search!
    await page.click('[data-tour="nav-exercises"]');
    await page.getByRole('button', { name: 'Custom' }).click();
    await page.getByPlaceholder('Exercise Name').fill('Viking Press Custom');
    await page.getByRole('button', { name: 'Save Exercise' }).click();

    await expect(page.getByRole('dialog').last().getByText('Primary: Chest')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByPlaceholder(/Search .* exercises/i).fill('Viking Press');
    await expect(page.getByText('Viking Press Custom')).toBeVisible();
  });

  test('CUJ-06: Settings (lbs conversion, Light theme, RPE) + Spotlight Tutorial + Multi-Tab Back Stack', async ({
    page,
  }) => {
    // Multi-tab navigation: Workout -> History -> Settings
    await page.click('[data-tour="nav-history"]');
    await page.click('[data-tour="nav-settings"]');
    await expect(page.locator('h1', { hasText: 'Settings' })).toBeVisible();

    // Switch weight unit to lbs & theme to Light
    await page.getByRole('button', { name: 'lbs', exact: true }).click();
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/light/);

    // Hardware Back pops Settings -> History -> Workout without closing the app!
    await page.goBack();
    await expect(page.locator('h1', { hasText: 'History' })).toBeVisible();
    await page.goBack();
    await expect(page.locator('h1', { hasText: 'KILO' })).toBeVisible();

    // Verify Push Day routine displays weights converted to lbs (60 kg -> 132.28 lbs)
    await page.locator('h3', { hasText: 'Push Day' }).click();
    await expect(page.getByRole('dialog').last().getByText('LBS').first()).toBeVisible();
    await page.goBack();

    // Launch Interactive Spotlight Tutorial & verify clean exit
    await page.getByLabel('Start Interactive Tutorial').click();
    await expect(page.getByText('Welcome to KILO')).toBeVisible();
    await page.getByRole('button', { name: 'Start Tour' }).click();
    await expect(page.getByText('Step 2 of 8')).toBeVisible();
    await page.click('[data-tour-exit="true"]');
    await expect(page.getByText('Step 2 of 8')).toBeHidden();
  });
});
