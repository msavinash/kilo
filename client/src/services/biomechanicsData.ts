import { Exercise } from '../types';
import { SEED_EXERCISES } from '../localDb/seedData';

export type BiomechPatternId =
  | 'bench_press'
  | 'incline_press'
  | 'chest_fly'
  | 'overhead_press'
  | 'lateral_raise'
  | 'dip_pushup'
  | 'vertical_pull'
  | 'horizontal_row'
  | 'bicep_curl'
  | 'tricep_extension'
  | 'rear_delt_facepull'
  | 'shrug_upright'
  | 'squat'
  | 'hip_hinge_deadlift'
  | 'lunge_split_squat'
  | 'leg_isolation'
  | 'core_flexion_plank'
  | 'cardio_conditioning';

export interface JointArticulation {
  joint: string;
  movement: string;
  rangeCue: string;
}

export interface MuscleRoles {
  agonist: string[];
  synergist: string[];
  stabilizer: string[];
}

export interface MovementPhases {
  eccentric: string;
  isometric: string;
  concentric: string;
}

export interface PhaseTimestamps {
  /** Normalized fraction (0..1) of video duration for mid-eccentric inspection */
  eccentric: number;
  /** Normalized fraction (0..1) of video duration for full stretch / peak contraction */
  stretchPeak: number;
  /** Normalized fraction (0..1) of video duration for mid-concentric drive */
  concentric: number;
}

export interface BiomechanicsPatternData {
  id: BiomechPatternId;
  title: string;
  planeOfMotion: string;
  chainType: 'Open Kinetic Chain' | 'Closed Kinetic Chain';
  videoUrl: string;
  posterUrl: string;
  phaseTimestamps: PhaseTimestamps;
  joints: JointArticulation[];
  muscles: MuscleRoles;
  phases: MovementPhases;
  commonFaults: string[];
  sources: string[];
}

const DEFAULT_PHASE_TIMESTAMPS: PhaseTimestamps = {
  eccentric: 0.25,
  stretchPeak: 0.5,
  concentric: 0.75,
};

export const BIOMECHANICS_PATTERNS: Record<BiomechPatternId, BiomechanicsPatternData> = {
  bench_press: {
    id: 'bench_press',
    title: 'Horizontal Press',
    planeOfMotion: 'Transverse & Sagittal Planes',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/bench-press-barbell.mp4',
    posterUrl: './videos/posters/bench-press-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Horizontal adduction & flexion',
        rangeCue: '45–65° humeral abduction (avoid 90° T-flare)',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Flexion to full extension',
        rangeCue: 'Forearms stacked vertically beneath load at bottom',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Isometric retraction & depression',
        rangeCue: 'Scapulae pinned firmly against bench pad',
      },
    ],
    muscles: {
      agonist: ['Pectoralis Major (Sternal Head)'],
      synergist: ['Pectoralis Major (Clavicular)', 'Anterior Deltoid', 'Triceps Brachii'],
      stabilizer: ['Rotator Cuff', 'Serratus Anterior', 'Lower Trapezius', 'Latissimus Dorsi'],
    },
    phases: {
      eccentric: 'Lower along a slight J-curve toward the lower sternum while keeping scapulae retracted.',
      isometric: 'Pause briefly near chest level under full pectoral tension without bouncing.',
      concentric: 'Drive upward and slightly back over the shoulder joint to stacked elbow lockout.',
    },
    commonFaults: [
      'Flaring elbows to 90°, increasing anterior shoulder shear and subacromial impingement',
      'Losing scapular retraction or protracting shoulders forward off the bench at lockout',
      'Bouncing the load off the ribcage or lifting glutes off the pad',
    ],
    sources: ['ExRx.net Kinesiology', 'NSCA Biomechanics'],
  },

  incline_press: {
    id: 'incline_press',
    title: 'Incline Upper-Chest Press',
    planeOfMotion: 'Oblique Sagittal-Transverse Plane',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/incline-bench-press-barbell.mp4',
    posterUrl: './videos/posters/incline-bench-press-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Oblique flexion & horizontal adduction',
        rangeCue: '30–45° bench incline; 45–60° humeral tuck',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Flexion to full extension',
        rangeCue: 'Wrists neutral and stacked directly over elbows',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Controlled upward rotation & retraction',
        rangeCue: 'Depress shoulders away from ears throughout press',
      },
    ],
    muscles: {
      agonist: ['Pectoralis Major (Clavicular Head)', 'Anterior Deltoid'],
      synergist: ['Pectoralis Major (Sternal Head)', 'Triceps Brachii'],
      stabilizer: ['Serratus Anterior', 'Rotator Cuff', 'Middle/Lower Trapezius'],
    },
    phases: {
      eccentric: 'Lower under control toward the upper clavicular chest line while maintaining wrist alignment.',
      isometric: 'Hold brief stretch across clavicular pectoral fibers just above the upper chest.',
      concentric: 'Press smoothly vertically over the glenohumeral pivot without hyperextending lumbar spine.',
    },
    commonFaults: [
      'Setting bench steeper than 45°, shifting primary torque almost entirely to anterior deltoids',
      'Excessive lumbar arch turning the incline angle back into a flat press trajectory',
      'Allowing elbows to drift behind the bar/dumbbell path during descent',
    ],
    sources: ['NSCA Biomechanics', 'ExRx.net Articulations', 'ACSM'],
  },

  chest_fly: {
    id: 'chest_fly',
    title: 'Horizontal Adduction Fly',
    planeOfMotion: 'Transverse Plane',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/chest-fly-dumbbell.mp4',
    posterUrl: './videos/posters/chest-fly-dumbbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Pure horizontal adduction',
        rangeCue: 'Arc stops roughly inline with torso plane (avoid hyperextension)',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Isometric slight flexion',
        rangeCue: 'Maintain fixed 15–25° soft elbow bend throughout arc',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Retraction under stretch to neutral stabilization',
        rangeCue: 'Keep chest proud so anterior capsule is protected',
      },
    ],
    muscles: {
      agonist: ['Pectoralis Major (Sternal & Clavicular)'],
      synergist: ['Anterior Deltoid', 'Biceps Brachii (Short Head)'],
      stabilizer: ['Brachialis', 'Rotator Cuff', 'Serratus Anterior', 'Wrist Flexors'],
    },
    phases: {
      eccentric: 'Open arms in a wide, fixed-elbow arc until a deep pectoral stretch is felt near torso depth.',
      isometric: 'Control peak external moment arm at wide stretch without letting shoulders roll forward.',
      concentric: 'Sweep humeri inward across the midline as if wrapping around a barrel.',
    },
    commonFaults: [
      'Flexing and extending elbows mid-rep, turning the isolation fly into a narrow press',
      'Dropping elbows excessively deep behind torso plane, straining the anterior GH capsule',
      'Shrugging upper traps and rolling humeral heads anteriorly at peak squeeze',
    ],
    sources: ['ExRx.net Kinesiology', 'Renaissance Periodization'],
  },

  overhead_press: {
    id: 'overhead_press',
    title: 'Vertical Overhead Press',
    planeOfMotion: 'Scapular & Frontal-Sagittal Planes',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/overhead-press-barbell.mp4',
    posterUrl: './videos/posters/overhead-press-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Flexion & scaption abduction',
        rangeCue: '0–180° elevation along ~30° scapular plane',
      },
      {
        joint: 'Scapulothoracic',
        movement: '2:1 Scapulohumeral upward rotation & elevation',
        rangeCue: 'Full upward rotation clears subacromial space overhead',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Full concentric extension',
        rangeCue: 'Elbows slightly forward of bar at start, stacked overhead',
      },
    ],
    muscles: {
      agonist: ['Anterior Deltoid', 'Lateral (Medial) Deltoid'],
      synergist: ['Triceps Brachii', 'Pectoralis Major (Clavicular)', 'Serratus Anterior'],
      stabilizer: ['Upper & Lower Trapezius', 'Rotator Cuff', 'Rectus Abdominis', 'Gluteus Maximus'],
    },
    phases: {
      eccentric: 'Lower load smoothly past chin to clavicular rack level with elbows tucked ~30° forward.',
      isometric: 'Brace ribcage down and glutes tight at clavicle height before initiating drive.',
      concentric: 'Press vertically while tucking chin back, moving head slightly through at full overhead stack.',
    },
    commonFaults: [
      'Hyperextending lumbar spine with flared ribs to compensate for restricted shoulder flexion',
      'Pressing forward out in front of center of mass instead of stacking load over mid-foot/ears',
      'Flaring elbows 90° wide at bottom, reducing initial deltoid/clavicular mechanical leverage',
    ],
    sources: ['NSCA Biomechanics', 'ExRx.net Kinesiology', 'Squat University'],
  },

  lateral_raise: {
    id: 'lateral_raise',
    title: 'Scapular-Plane Shoulder Abduction',
    planeOfMotion: 'Scapular Plane (~30° Anterior to Frontal)',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/lateral-raise-dumbbell.mp4',
    posterUrl: './videos/posters/lateral-raise-dumbbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Scaption abduction / elevation',
        rangeCue: 'Raise to ~85–95° humeral abduction in 20–30° scaption plane',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Controlled upward rotation',
        rangeCue: 'Depress shoulder girdle initially to limit upper-trap takeover',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Isometric soft flexion',
        rangeCue: 'Fixed 10–20° bend; lead outward through elbows, not wrists',
      },
    ],
    muscles: {
      agonist: ['Lateral (Medial) Deltoid'],
      synergist: ['Anterior Deltoid', 'Supraspinatus'],
      stabilizer: ['Upper & Middle Trapezius', 'Serratus Anterior', 'Wrist Extensors', 'Core'],
    },
    phases: {
      eccentric: 'Lower weights over 2 seconds resisting gravity without losing deltoid tension at the bottom.',
      isometric: 'Pause momentarily at shoulder height where perpendicular gravity moment arm peaks.',
      concentric: 'Sweep arms outward and slightly forward (scaption) leading with the elbows.',
    },
    commonFaults: [
      'Using hip/torso momentum swing to bypass the deltoid torque curve',
      'Internally rotating shoulders ("pouring the pitcher"), narrowing the subacromial space',
      'Shrugging scapulae upward early, shifting load from lateral deltoids to upper trapezius',
    ],
    sources: ['ExRx.net Kinesiology', 'ACSM', 'Renaissance Periodization'],
  },

  dip_pushup: {
    id: 'dip_pushup',
    title: 'Closed-Chain Push-Up & Dip',
    planeOfMotion: 'Sagittal & Transverse Planes',
    chainType: 'Closed Kinetic Chain',
    videoUrl: './videos/ex/push-up.mp4',
    posterUrl: './videos/posters/push-up.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Flexion / horizontal adduction',
        rangeCue: 'Stop descent when humerus reaches ~parallel (~90° elbow)',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Deep flexion to full extension',
        rangeCue: 'Track elbows 30–45° from torso rather than flaring wide',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Controlled retraction to protraction ("plus")',
        rangeCue: 'Allow natural scapular glide; avoid anterior humeral tilt',
      },
    ],
    muscles: {
      agonist: ['Pectoralis Major (Sternal Head)', 'Triceps Brachii'],
      synergist: ['Anterior Deltoid', 'Serratus Anterior'],
      stabilizer: ['Rectus Abdominis', 'Transversus Abdominis', 'Lower Trapezius', 'Glutes'],
    },
    phases: {
      eccentric: 'Lower body as a rigid unit under control until shoulders reach elbow level.',
      isometric: 'Stabilize scapulae at bottom stretch without letting shoulders shrug toward ears.',
      concentric: 'Drive hands into floor/bars to full elbow extension and stable scapular depression/protraction.',
    },
    commonFaults: [
      'Dropping into excessive glenohumeral hyperextension on dips with anteriorly rolled shoulders',
      'Sagging hips / lumbar hyperextension during push-ups due to lost anterior core bracing',
      'Flaring elbows wide to 90°, overloading wrist and anterior shoulder structures',
    ],
    sources: ['NSCA Biomechanics', 'ExRx.net Kinesiology'],
  },

  vertical_pull: {
    id: 'vertical_pull',
    title: 'Vertical Pull (Pull-Up & Pulldown)',
    planeOfMotion: 'Frontal & Sagittal Planes',
    chainType: 'Closed Kinetic Chain',
    videoUrl: './videos/ex/pull-up.mp4',
    posterUrl: './videos/posters/pull-up.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Adduction & extension',
        rangeCue: '170° overhead stretch down to humeral alignment at ribs',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Depression, downward rotation & retraction',
        rangeCue: 'Initiate rep by depressing scapulae before elbow bend',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Concentric flexion',
        rangeCue: 'Drive elbows downward toward iliac crest (hips)',
      },
    ],
    muscles: {
      agonist: ['Latissimus Dorsi', 'Teres Major'],
      synergist: ['Biceps Brachii', 'Brachialis', 'Brachioradialis', 'Rhomboids', 'Lower Trapezius'],
      stabilizer: ['Posterior Deltoid', 'Pectoralis Minor', 'Rectus Abdominis', 'Forearm Flexors'],
    },
    phases: {
      eccentric: 'Extend arms smoothly overhead into a controlled lat stretch while maintaining active shoulders.',
      isometric: 'Hold peak contraction briefly with upper sternum elevated toward bar and lats engaged.',
      concentric: 'Depress shoulder blades first, then drive elbows down and in toward the ribcage.',
    },
    commonFaults: [
      'Pulling behind the neck, forcing extreme external rotation + abduction strain on rotator cuff',
      'Rounding shoulders forward at the bottom of the pull as elbows drift behind torso',
      'Excessive torso layback or kipping swing turning vertical adduction into momentum',
    ],
    sources: ['ExRx.net Kinesiology', 'NSCA Biomechanics'],
  },

  horizontal_row: {
    id: 'horizontal_row',
    title: 'Horizontal Row',
    planeOfMotion: 'Sagittal & Transverse Planes',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/bent-over-row-barbell.mp4',
    posterUrl: './videos/posters/bent-over-row-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Extension & transverse abduction',
        rangeCue: 'Tuck ~30° for lat bias or ~60° flare for upper-back bias',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Protraction stretch to full retraction',
        rangeCue: 'Allow controlled scapular protraction at stretch; squeeze at peak',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Flexion along pulling vector',
        rangeCue: 'Forearms align directly with cable/gravity line of pull',
      },
    ],
    muscles: {
      agonist: ['Latissimus Dorsi', 'Rhomboids', 'Middle Trapezius'],
      synergist: ['Teres Major', 'Posterior Deltoid', 'Biceps Brachii', 'Brachialis'],
      stabilizer: ['Erector Spinae', 'Hamstrings (Bent-Over)', 'Transversus Abdominis', 'Rotator Cuff'],
    },
    phases: {
      eccentric: 'Extend arms forward while letting scapulae glide smoothly around ribcage with neutral spine.',
      isometric: 'Squeeze shoulder blades together for 1 second with handle/bar contacting torso.',
      concentric: 'Retract scapulae and drive elbows backward without jerking the lumbar spine.',
    },
    commonFaults: [
      'Heaving torso backward via lumbar extension momentum instead of retracting scapulae',
      'Over-pulling elbows far past torso midline, causing anterior humeral head glide',
      'Flexing wrists inward at peak contraction, overloading forearm flexors over back muscles',
    ],
    sources: ['NSCA Biomechanics', 'ExRx.net Kinesiology', 'Renaissance Periodization'],
  },

  bicep_curl: {
    id: 'bicep_curl',
    title: 'Elbow Flexion Curl',
    planeOfMotion: 'Sagittal Plane',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/bicep-curl-barbell.mp4',
    posterUrl: './videos/posters/bicep-curl-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Full flexion & eccentric extension',
        rangeCue: '0–135° elbow arc around stationary humeral axis',
      },
      {
        joint: 'Radioulnar (Forearm)',
        movement: 'Supination (or neutral in hammer grip)',
        rangeCue: 'Actively supinate pinky upward to peak biceps brachii recruitment',
      },
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Isometric neutral stabilization',
        rangeCue: 'Keep upper arms pinned vertically by ribcage',
      },
    ],
    muscles: {
      agonist: ['Biceps Brachii (Long & Short Heads)', 'Brachialis'],
      synergist: ['Brachioradialis', 'Pronator Teres'],
      stabilizer: ['Anterior Deltoid', 'Wrist Flexors & Extensors', 'Middle Trapezius', 'Core'],
    },
    phases: {
      eccentric: 'Lower weight smoothly to near-full elbow extension to load lengthened biceps fibers.',
      isometric: 'Squeeze peak elbow flexion and forearm supination without letting elbows swing forward.',
      concentric: 'Flex elbows smoothly in a clean sagittal arc while keeping torso upright and still.',
    },
    commonFaults: [
      'Swinging hips and leaning lumbar spine backward to overcome mid-range sticking point',
      'Driving elbows far forward via anterior deltoid flexion, removing load at the top',
      'Cutting bottom 30° of extension short and losing high-hypertrophy lengthened tension',
    ],
    sources: ['ExRx.net Kinesiology', 'ACSM', 'Renaissance Periodization'],
  },

  tricep_extension: {
    id: 'tricep_extension',
    title: 'Elbow Extension (Triceps)',
    planeOfMotion: 'Sagittal Plane',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/triceps-pushdown-cable.mp4',
    posterUrl: './videos/posters/triceps-pushdown-cable.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Isolated concentric extension',
        rangeCue: '~120° elbow flexion to full 0° terminal lockout',
      },
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Isometric fixation (0° pushdown / 160° overhead)',
        rangeCue: 'Lock humerus stationary so only forearm pivots around elbow',
      },
      {
        joint: 'Radiocarpal (Wrist)',
        movement: 'Isometric neutral alignment',
        rangeCue: 'Prevent wrist collapse backward under load',
      },
    ],
    muscles: {
      agonist: ['Triceps Brachii (Lateral, Medial & Long Heads)'],
      synergist: ['Anconeus'],
      stabilizer: ['Latissimus Dorsi', 'Rotator Cuff', 'Wrist Extensors & Flexors', 'Rectus Abdominis'],
    },
    phases: {
      eccentric: 'Allow forearms to fold upward/backward until forearm meets biceps without moving humerus.',
      isometric: 'Hold full terminal elbow extension for 1 second to maximize lateral/medial head contraction.',
      concentric: 'Extend forearms forcefully around fixed elbow pivot to crisp lockout.',
    },
    commonFaults: [
      'Letting elbows drift forward and downward each rep, turning extension into a lat/pec press',
      'Flaring elbows outward away from sagittal plane, increasing medial epicondyle (elbow) stress',
      'Stopping short of full elbow lockout or cutting top eccentric flexion short',
    ],
    sources: ['ExRx.net Kinesiology', 'NSCA Biomechanics'],
  },

  rear_delt_facepull: {
    id: 'rear_delt_facepull',
    title: 'Posterior Deltoid & External Rotation',
    planeOfMotion: 'Transverse & Scapular Planes',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/face-pull.mp4',
    posterUrl: './videos/posters/face-pull.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Horizontal abduction & external rotation',
        rangeCue: 'Abduct humeri ~75–90° while externally rotating thumbs back',
      },
      {
        joint: 'Scapulothoracic',
        movement: 'Controlled retraction & depression',
        rangeCue: 'Keep upper traps relaxed as shoulder blades glide together',
      },
      {
        joint: 'Humeroulnar (Elbow)',
        movement: 'Flexion (Face Pull) or fixed soft bend (Reverse Fly)',
        rangeCue: 'Wrists finish above/behind elbows on face pulls',
      },
    ],
    muscles: {
      agonist: ['Posterior Deltoid', 'Infraspinatus', 'Teres Minor'],
      synergist: ['Middle Trapezius', 'Lower Trapezius', 'Rhomboids'],
      stabilizer: ['Biceps Brachii', 'Brachialis', 'Erector Spinae', 'Core'],
    },
    phases: {
      eccentric: 'Return arms forward smoothly under tension without losing neutral spine posture.',
      isometric: 'Hold terminal external rotation and rear-delt contraction for 1 second near forehead/ears.',
      concentric: 'Sweep elbows high and wide while rotating knuckles backward into double-biceps alignment.',
    },
    commonFaults: [
      'Pulling toward chest with internally rotated shoulders (elbows above wrists), risking impingement',
      'Using excessive load and lumbar lean-back, letting heavy upper traps dominate small rear delts',
      'Jutting chin and cervical spine forward to meet the rope instead of completing humeral range',
    ],
    sources: ['NSCA Structural Balance', 'ExRx.net Kinesiology'],
  },

  shrug_upright: {
    id: 'shrug_upright',
    title: 'Scapular Elevation & Forearm/Grip',
    planeOfMotion: 'Frontal & Sagittal Planes',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/shrug-barbell.mp4',
    posterUrl: './videos/posters/shrug-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Scapulothoracic',
        movement: 'Linear elevation & slight retraction',
        rangeCue: 'Elevate upward and slightly back along ~30° upper-trap fiber line',
      },
      {
        joint: 'Glenohumeral (Shoulder)',
        movement: 'Isometric hang (or ≤75° scaption on upright row)',
        rangeCue: 'On upright rows, stop elbows just below shoulder level to spare acromion',
      },
      {
        joint: 'Radiocarpal (Wrist)',
        movement: 'Isometric grip or isolated wrist flexion/extension',
        rangeCue: 'Maintain neutral cervical spine without jutting head forward',
      },
    ],
    muscles: {
      agonist: ['Upper Trapezius', 'Levator Scapulae', 'Forearm Flexors & Extensors'],
      synergist: ['Middle Trapezius', 'Rhomboids', 'Lateral Deltoid (Upright Row)'],
      stabilizer: ['Erector Spinae', 'Transversus Abdominis', 'Rotator Cuff'],
    },
    phases: {
      eccentric: 'Lower shoulders or wrists smoothly into a controlled stretch without bouncing.',
      isometric: 'Hold peak elevation/flexion for 1 full second to eliminate momentum bounce.',
      concentric: 'Drive shoulder girdle straight up toward ears while keeping arms straight as hooks.',
    },
    commonFaults: [
      'Rolling shoulders in circles under heavy load, adding shear without extra trap activation',
      'Pulling narrow-grip upright rows above 90° internal rotation, causing subacromial impingement',
      'Jutting head forward ("chicken neck") and flexing elbows to shorten vertical travel',
    ],
    sources: ['ExRx.net Kinesiology', 'NSCA Biomechanics', 'ACSM'],
  },

  squat: {
    id: 'squat',
    title: 'Bilateral Squat & Leg Press',
    planeOfMotion: 'Sagittal Plane',
    chainType: 'Closed Kinetic Chain',
    videoUrl: './videos/ex/squat-barbell.mp4',
    posterUrl: './videos/posters/squat-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Coxofemoral (Hip)',
        movement: 'Simultaneous flexion to concentric extension',
        rangeCue: 'Hip crease descends to or below top of patella (parallel+)',
      },
      {
        joint: 'Tibiofemoral (Knee)',
        movement: 'Deep flexion to extension',
        rangeCue: 'Track knees directly in line with 2nd/3rd toes throughout',
      },
      {
        joint: 'Talocrural (Ankle)',
        movement: 'Controlled dorsiflexion to plantarflexion',
        rangeCue: '15–25° tibial forward translation with tripod foot planted',
      },
    ],
    muscles: {
      agonist: ['Quadriceps Femoris (Vasti & Rectus Femoris)', 'Gluteus Maximus'],
      synergist: ['Adductor Magnus', 'Soleus'],
      stabilizer: ['Erector Spinae', 'Transversus Abdominis', 'Obliques', 'Hamstrings', 'Gluteus Medius'],
    },
    phases: {
      eccentric: 'Brace 360° intra-abdominal pressure and break hips and knees together, sitting smoothly down.',
      isometric: 'Maintain active spinal neutrality and knee tracking at bottom depth without pelvic wink.',
      concentric: 'Drive floor away through full mid-foot tripod while hips and chest rise at identical rate.',
    },
    commonFaults: [
      'Dynamic knee valgus (knees caving inward) during ascent from bottom hole',
      'Hips shooting up faster than chest ("stripper squat"), shifting load dangerously onto lumbar spine',
      'Loss of lumbar neutrality ("butt wink") or heels lifting due to ankle dorsiflexion restriction',
    ],
    sources: ['NSCA Biomechanics', 'Squat University', 'ExRx.net Kinesiology'],
  },

  hip_hinge_deadlift: {
    id: 'hip_hinge_deadlift',
    title: 'Posterior-Chain Hip Hinge & Deadlift',
    planeOfMotion: 'Sagittal Plane',
    chainType: 'Closed Kinetic Chain',
    videoUrl: './videos/ex/deadlift-barbell.mp4',
    posterUrl: './videos/posters/deadlift-barbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Coxofemoral (Hip)',
        movement: 'High-torque flexion to full extension',
        rangeCue: 'Translate pelvis posteriorly; finish via glute extension (0° hip)',
      },
      {
        joint: 'Tibiofemoral (Knee)',
        movement: 'Moderate extension (Deadlift) or fixed ~15–20° (RDL)',
        rangeCue: 'Keep shins nearly vertical on RDLs to maximize hamstring stretch',
      },
      {
        joint: 'Thoracolumbar Spine',
        movement: 'Isometric neutral anti-flexion brace',
        rangeCue: 'Zero intervertebral flexion; bar stays directly over mid-foot',
      },
    ],
    muscles: {
      agonist: ['Gluteus Maximus', 'Hamstrings (Biceps Femoris, Semitendinosus, Semimembranosus)'],
      synergist: ['Adductor Magnus', 'Quadriceps (Floor Break)', 'Erector Spinae'],
      stabilizer: ['Latissimus Dorsi', 'Trapezius', 'Rhomboids', 'Transversus Abdominis', 'Forearm Flexors'],
    },
    phases: {
      eccentric: 'Push hips straight backward while keeping load grazing thighs/shins and lats depressed.',
      isometric: 'Pull slack out of bar / hold hamstring end-range stretch before lumbar spine begins to round.',
      concentric: 'Wedge hips forward powerfully as load clears knees into tall, glute-driven lockout.',
    },
    commonFaults: [
      'Lumbar spinal flexion ("cat-backing") as bar drifts forward away from shins/mid-foot',
      'Hyperextending lower back at lockout instead of finishing with neutral glute extension',
      'Squatting the hinge by pushing knees excessively forward rather than translating hips back',
    ],
    sources: ['NSCA Biomechanics', 'ExRx.net Kinesiology', 'Squat University'],
  },

  lunge_split_squat: {
    id: 'lunge_split_squat',
    title: 'Unilateral Lunge & Split Squat',
    planeOfMotion: 'Sagittal Plane (Frontal Anti-Rotation)',
    chainType: 'Closed Kinetic Chain',
    videoUrl: './videos/ex/lunge-dumbbell.mp4',
    posterUrl: './videos/posters/lunge-dumbbell.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Lead Coxofemoral (Hip)',
        movement: 'Unilateral flexion to extension',
        rangeCue: 'Slight forward torso lean increases glute bias; upright biases quads',
      },
      {
        joint: 'Lead Tibiofemoral (Knee)',
        movement: 'Deep unilateral flexion to extension',
        rangeCue: 'Keep knee stacked inline with 2nd toe without medial collapse',
      },
      {
        joint: 'Pelvis & Trail Hip',
        movement: 'Frontal-plane anti-drop & hip flexor stretch',
        rangeCue: 'Keep pelvis level (prevent Trendelenburg hip drop)',
      },
    ],
    muscles: {
      agonist: ['Quadriceps Femoris', 'Gluteus Maximus'],
      synergist: ['Adductor Magnus', 'Hamstrings', 'Soleus'],
      stabilizer: ['Gluteus Medius & Minimus', 'Quadratus Lumborum', 'Obliques', 'Intrinsic Foot'],
    },
    phases: {
      eccentric: 'Descend vertically on hip-width railroad-track stance until rear knee hovers above floor.',
      isometric: 'Control pelvic stability and lead-heel contact at deepest split stretch.',
      concentric: 'Drive through lead mid-foot and heel to full single-leg hip and knee extension.',
    },
    commonFaults: [
      'Stepping on a narrow "tightrope" line, causing lateral instability and medial knee valgus',
      'Allowing front heel to lift or slamming trailing patella onto the floor',
      'Pushing excessively off rear foot instead of loading 80–90% onto the working lead leg',
    ],
    sources: ['NSCA Biomechanics', 'ExRx.net Kinesiology', 'Squat University'],
  },

  leg_isolation: {
    id: 'leg_isolation',
    title: 'Single-Joint Knee & Ankle Isolation',
    planeOfMotion: 'Sagittal Plane',
    chainType: 'Open Kinetic Chain',
    videoUrl: './videos/ex/leg-extension-machine.mp4',
    posterUrl: './videos/posters/leg-extension-machine.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Tibiofemoral (Knee)',
        movement: 'Isolated extension (Quads) or flexion (Hamstrings)',
        rangeCue: 'Align anatomical knee joint axis directly with machine cam pivot',
      },
      {
        joint: 'Talocrural (Ankle)',
        movement: 'Plantarflexion & dorsiflexion (Calf Raise)',
        rangeCue: 'Full Achilles dorsiflexion stretch to high 1st-metatarsal rise',
      },
      {
        joint: 'Lumbopelvic Complex',
        movement: 'Isometric seat/pad stabilization',
        rangeCue: 'Keep pelvis anchored into seat back via handles to prevent cheating',
      },
    ],
    muscles: {
      agonist: ['Quadriceps Femoris', 'Hamstrings', 'Gastrocnemius & Soleus'],
      synergist: ['Gracilis', 'Sartorius', 'Tibialis Posterior (Calves)'],
      stabilizer: ['Rectus Abdominis', 'Hip Flexors / Extensors', 'Tibialis Anterior'],
    },
    phases: {
      eccentric: 'Lower weight stack slowly over 2–3 seconds into full lengthened stretch.',
      isometric: 'Hold peak shortened contraction (or deep Achilles stretch on calves) for 1 full second.',
      concentric: 'Contract smoothly around single joint axis without lifting hips off pad.',
    },
    commonFaults: [
      'Misaligning knee joint with machine pivot cam, creating abnormal patellofemoral shear',
      'Lifting hips off leg-curl / leg-extension pad using lumbar momentum',
      'Bouncing calf raises rapidly off the Achilles tendon elastic reflex without pausing at stretch',
    ],
    sources: ['ExRx.net Kinesiology', 'ACSM', 'Renaissance Periodization'],
  },

  core_flexion_plank: {
    id: 'core_flexion_plank',
    title: 'Spinal Flexion & Anti-Extension Core',
    planeOfMotion: 'Sagittal & Transverse Planes',
    chainType: 'Closed Kinetic Chain',
    videoUrl: './videos/ex/crunch.mp4',
    posterUrl: './videos/posters/crunch.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Thoracolumbar Spine',
        movement: 'Intervertebral flexion or isometric anti-extension',
        rangeCue: 'Curl ribcage toward pelvis (or lock posterior pelvic tilt in plank)',
      },
      {
        joint: 'Lumbopelvic Junction',
        movement: 'Active posterior pelvic tilt',
        rangeCue: 'Roll pubic symphysis upward on leg raises to recruit rectus abdominis',
      },
      {
        joint: 'Cervical Spine & Scapulae',
        movement: 'Isometric neutral alignment',
        rangeCue: 'Avoid yanking neck; protract scapulae firmly on planks/rollouts',
      },
    ],
    muscles: {
      agonist: ['Rectus Abdominis', 'External & Internal Obliques'],
      synergist: ['Transversus Abdominis', 'Iliopsoas (Leg Raise)'],
      stabilizer: ['Serratus Anterior', 'Gluteus Maximus (Plank)', 'Latissimus Dorsi', 'Quadriceps'],
    },
    phases: {
      eccentric: 'Uncurl spine vertebra-by-vertebra under tension without letting lower back hyperextend.',
      isometric: 'Exhale fully at peak contraction (or sustain 360° plank brace with glutes engaged).',
      concentric: 'Flex ribcage toward pelvis (or curl pelvis upward past 90° hip angle on hanging raises).',
    },
    commonFaults: [
      'Hinging purely at the hips with a flat spine, training iliopsoas hip flexors instead of abs',
      'Allowing anterior pelvic tilt / lumbar sag during planks and ab-wheel rollouts',
      'Pulling forcefully behind the head, placing high flexion shear on cervical discs',
    ],
    sources: ['NSCA Biomechanics', 'ExRx.net Kinesiology', 'ACSM'],
  },

  cardio_conditioning: {
    id: 'cardio_conditioning',
    title: 'Cyclic Gait, Ergometer & Conditioning',
    planeOfMotion: 'Sagittal Multi-Joint Kinetic Chain',
    chainType: 'Closed Kinetic Chain',
    videoUrl: './videos/ex/running-treadmill.mp4',
    posterUrl: './videos/posters/running-treadmill.jpg',
    phaseTimestamps: DEFAULT_PHASE_TIMESTAMPS,
    joints: [
      {
        joint: 'Coxofemoral (Hip)',
        movement: 'Rhythmic extension drive & swing flexion',
        rangeCue: 'Full posterior hip extension propulsion without lumbar over-arch',
      },
      {
        joint: 'Tibiofemoral (Knee)',
        movement: 'Shock-absorption flexion & concentric propulsion',
        rangeCue: 'Foot lands softly beneath center of mass (avoid over-striding)',
      },
      {
        joint: 'Talocrural (Ankle) & Trunk',
        movement: 'Dorsiflexion loading to elastic plantarflexion',
        rangeCue: 'Tall neutral torso posture; sequence legs -> trunk -> arms on rower',
      },
    ],
    muscles: {
      agonist: ['Quadriceps Femoris', 'Gluteus Maximus', 'Gastrocnemius & Soleus'],
      synergist: ['Hamstrings', 'Latissimus Dorsi (Rowing)', 'Iliopsoas', 'Deltoids'],
      stabilizer: ['Transversus Abdominis', 'Gluteus Medius', 'Erector Spinae', 'Tibialis Anterior'],
    },
    phases: {
      eccentric: 'Absorb ground reaction force under center of mass (or recover smoothly forward on rower).',
      isometric: 'Maintain stiff, reactive core-pelvis transfer during mid-stance / catch transition.',
      concentric: 'Drive powerfully through triple extension (hip, knee, ankle) for efficient forward propulsion.',
    },
    commonFaults: [
      'Over-striding with heel landing far ahead of center of mass, creating high braking knee shear',
      'Breaking sequence on rowing ergometer (pulling arms early before leg drive completes)',
      'Collapsing thoracic posture forward under fatigue, restricting diaphragmatic breathing mechanics',
    ],
    sources: ['ACSM Guidelines', 'NSCA Conditioning Biomechanics', 'ExRx.net'],
  },
};

export function exerciseToSlug(exerciseName: string): string {
  return exerciseName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SEED_NAME_SET = new Set(SEED_EXERCISES.map((ex) => ex.name.trim().toLowerCase()));
const SEED_SLUG_SET = new Set<string>();
const SEED_TOKEN_KEY_TO_SLUG = new Map<string, string>();

for (const ex of SEED_EXERCISES) {
  const slug = exerciseToSlug(ex.name);
  if (!slug) continue;
  SEED_SLUG_SET.add(slug);
  const tokenKey = slug.split('-').filter(Boolean).sort().join('-');
  if (!SEED_TOKEN_KEY_TO_SLUG.has(tokenKey)) {
    SEED_TOKEN_KEY_TO_SLUG.set(tokenKey, slug);
  }
}

export function isKnownSeedExercise(exerciseName: string): boolean {
  const trimmed = exerciseName.trim();
  if (!trimmed) return false;
  return SEED_NAME_SET.has(trimmed.toLowerCase()) || SEED_SLUG_SET.has(exerciseToSlug(trimmed));
}

/**
 * Resolves an exercise name to its 1:1 ExerciseDB asset slug (covering all 171 seed exercises
 * plus punctuation/word-order variants such as "Barbell Bench Press" -> "bench-press-barbell").
 */
export function resolveExerciseMediaSlug(exerciseName: string): string | null {
  const slug = exerciseToSlug(exerciseName);
  if (!slug) return null;
  if (SEED_SLUG_SET.has(slug)) return slug;
  const tokenKey = slug.split('-').filter(Boolean).sort().join('-');
  return SEED_TOKEN_KEY_TO_SLUG.get(tokenKey) ?? null;
}

/**
 * Deterministic classifier mapping all 171 seed exercises (plus custom exercises)
 * to one of the 18 researched anatomical movement patterns.
 */
export function classifyBiomechPattern(
  input:
    | Exercise
    | { name: string; muscleGroup?: string; equipment?: string; isCustom?: boolean }
    | string
): BiomechPatternId {
  const nameRaw = typeof input === 'string' ? input : input.name;
  const muscleRaw = typeof input === 'string' ? '' : input.muscleGroup || '';
  const n = nameRaw.trim().toLowerCase();
  const m = muscleRaw.trim().toLowerCase();

  // 1. Cardio & full-body conditioning cyclic movements (must precede "row" for Rowing Machine)
  if (
    m === 'cardio' ||
    n.includes('rowing machine') ||
    n.includes('running') ||
    n.includes('walking (treadmill)') ||
    n.includes('cycling') ||
    n.includes('spinning') ||
    n.includes('stair machine') ||
    n.includes('elliptical') ||
    n.includes('jump rope') ||
    n.includes('swimming') ||
    n.includes('burpee') ||
    n.includes('sled push')
  ) {
    return 'cardio_conditioning';
  }

  // 2. Core / Abdominal spinal flexion & anti-extension
  if (
    m === 'abs' ||
    n.includes('crunch') ||
    n.includes('plank') ||
    n.includes('ab wheel') ||
    n.includes('russian twist') ||
    n.includes('cable twist') ||
    n.includes('pallof press') ||
    n.includes('hanging leg raise') ||
    n.includes('hanging knee raise') ||
    n.includes('leg raise')
  ) {
    return 'core_flexion_plank';
  }

  // 3. Chest fly / horizontal adduction (must precede "incline" for Incline Chest Fly, exclude Rear Delt / Reverse Fly)
  if (
    n.includes('rear delt') ||
    n.includes('face pull') ||
    n.includes('reverse fly') ||
    n.includes('reverse pec deck')
  ) {
    return 'rear_delt_facepull';
  }

  if (n.includes('fly') || n.includes('pec deck') || n.includes('butterfly') || n.includes('crossover')) {
    return 'chest_fly';
  }

  // 4. Shrugs, upright rows, forearm/wrist & grip (must precede "row" for Upright Row and "curl" for Wrist Curl, but exclude Bicep Wrist Curl)
  if (
    n.includes('shrug') ||
    n.includes('upright row') ||
    n.includes('farmers walk') ||
    n.includes('wrist roller') ||
    n.includes('dead hang') ||
    (n.includes('wrist curl') && !n.includes('bicep'))
  ) {
    return 'shrug_upright';
  }

  // 5. Bicep curls (must precede "incline" for Incline Dumbbell Curl and "leg curl" check)
  if (
    m === 'biceps' ||
    n.includes('bicep') ||
    n.includes('hammer curl') ||
    n.includes('preacher curl') ||
    n.includes('concentration curl') ||
    n.includes('spider curl') ||
    n.includes('reverse curl') ||
    n.includes('incline dumbbell curl')
  ) {
    return 'bicep_curl';
  }

  // 6. Closed-chain dips & push-ups (must precede triceps & bench press)
  if (n.includes('push up') || n.includes('push-up') || n.includes('pushup') || n.includes('dip')) {
    return 'dip_pushup';
  }

  // 7. Tricep extensions (exclude Close Grip Bench Press which is horizontal bench press)
  if (
    n.includes('skullcrusher') ||
    n.includes('pushdown') ||
    n.includes('triceps extension') ||
    n.includes('tricep extension') ||
    n.includes('triceps press') ||
    n.includes('triceps kickback') ||
    (m === 'triceps' && !n.includes('bench press'))
  ) {
    return 'tricep_extension';
  }

  // 8. Horizontal rows (must precede "incline" for Chest Supported Incline Row)
  if (n.includes('row')) {
    return 'horizontal_row';
  }

  // 9. Vertical pulls
  if (
    n.includes('pull up') ||
    n.includes('pull-up') ||
    n.includes('chin up') ||
    n.includes('chin-up') ||
    n.includes('pulldown')
  ) {
    return 'vertical_pull';
  }

  // 10. Incline presses
  if (n.includes('incline') && n.includes('press')) {
    return 'incline_press';
  }

  // 11. Flat / Decline / Close-Grip Horizontal Bench & Chest Presses
  if (n.includes('bench press') || n.includes('chest press')) {
    return 'bench_press';
  }

  // 12. Lateral & Front Raises
  if (n.includes('lateral raise') || n.includes('front raise')) {
    return 'lateral_raise';
  }

  // 13. Overhead Vertical Presses (including Clean & Jerk, Turkish Get Up, Arnold/Push/Shoulder Press)
  if (
    n.includes('overhead press') ||
    n.includes('shoulder press') ||
    n.includes('arnold press') ||
    n.includes('push press') ||
    n.includes('clean and jerk') ||
    n.includes('turkish get up')
  ) {
    return 'overhead_press';
  }

  // 14. Unilateral Lunges, Split Squats & Step-Ups (must precede bilateral Squat)
  if (n.includes('lunge') || n.includes('split squat') || n.includes('step up')) {
    return 'lunge_split_squat';
  }

  // 15. Single-joint Leg & Calf Isolation (must precede Squat for Sissy Squat / Calf Press on Leg Press)
  if (
    m === 'calves' ||
    n.includes('calf') ||
    n.includes('leg extension') ||
    n.includes('leg curl') ||
    n.includes('nordic') ||
    n.includes('glute ham raise') ||
    n.includes('sissy squat') ||
    n.includes('hip abduction') ||
    n.includes('hip adduction') ||
    n.includes('glute kickback')
  ) {
    return 'leg_isolation';
  }

  // 16. Bilateral Squats, Leg Press & Thrusters
  if (n.includes('squat') || n.includes('leg press') || n.includes('thruster')) {
    return 'squat';
  }

  // 17. Posterior-chain Hip Hinges, Deadlifts, Hip Thrusts, Swings & Cleans
  if (
    n.includes('deadlift') ||
    n.includes('hip thrust') ||
    n.includes('glute bridge') ||
    n.includes('good morning') ||
    n.includes('back extension') ||
    n.includes('hyperextension') ||
    n.includes('pull through') ||
    n.includes('kettlebell swing') ||
    n.includes('power clean')
  ) {
    return 'hip_hinge_deadlift';
  }

  // 18. Fallback by muscleGroup so custom exercises also get sensible biomechanics in detail view
  switch (m) {
    case 'chest':
      return 'bench_press';
    case 'back':
      return 'horizontal_row';
    case 'shoulders':
      return 'overhead_press';
    case 'traps':
    case 'forearms':
      return 'shrug_upright';
    case 'quadriceps':
      return 'squat';
    case 'hamstrings':
    case 'glutes':
      return 'hip_hinge_deadlift';
    case 'calves':
      return 'leg_isolation';
    case 'abs':
      return 'core_flexion_plank';
    default:
      return 'squat';
  }
}

export function getBiomechanicsForExercise(
  input:
    | Exercise
    | { name: string; muscleGroup?: string; equipment?: string; isCustom?: boolean }
    | string
): BiomechanicsPatternData {
  const patternId = classifyBiomechPattern(input);
  const basePattern = BIOMECHANICS_PATTERNS[patternId];
  const nameRaw = typeof input === 'string' ? input : input.name;
  const matchedSlug = resolveExerciseMediaSlug(nameRaw);

  if (matchedSlug) {
    return {
      ...basePattern,
      videoUrl: `./videos/ex/${matchedSlug}.mp4`,
      posterUrl: `./videos/posters/${matchedSlug}.jpg`,
    };
  }

  return basePattern;
}

/**
 * Resolves the 1:1 white-studio ExerciseDB poster path (`./videos/posters/<slug>.jpg`)
 * for ExerciseThumbnail. Falls back to the movement pattern's canonical poster for recognizable
 * non-custom exercises, or returns `null` for custom unknown exercises so `<MuscleBadge>` renders.
 */
export function getBiomechanicsPosterUrl(
  exerciseName: string,
  muscleGroup?: string,
  isCustom?: boolean
): string | null {
  const trimmed = exerciseName.trim();
  if (!trimmed) return null;

  const matchedSlug = resolveExerciseMediaSlug(trimmed);
  if (matchedSlug) {
    return `./videos/posters/${matchedSlug}.jpg`;
  }

  if (isCustom) return null;

  const lower = trimmed.toLowerCase();
  const recognizableKeyword =
    /(press|bench|fly|squat|deadlift|lunge|row|pull|chin|curl|pushdown|skullcrusher|extension|raise|dip|push ?up|shrug|crunch|plank|thrust|calf|run|cycle|jump|swing|clean)/i.test(
      lower
    );
  if (!recognizableKeyword) {
    return null;
  }

  const patternId = classifyBiomechPattern({ name: trimmed, muscleGroup });
  return BIOMECHANICS_PATTERNS[patternId].posterUrl;
}

const warmedVideoUrls = new Set<string>();

/**
 * Pre-warms an exercise's MP4 loop on pointer-down / hover so playback starts on Frame 0
 * when ExerciseDetailModal slides open.
 */
export function warmExerciseVideo(exerciseName: string, muscleGroup?: string): void {
  if (typeof document === 'undefined') return;
  const { videoUrl } = getBiomechanicsForExercise({ name: exerciseName, muscleGroup });
  if (!videoUrl || warmedVideoUrls.has(videoUrl)) return;
  warmedVideoUrls.add(videoUrl);
  try {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'video';
    link.href = videoUrl;
    document.head.appendChild(link);
  } catch {
    // ignore preload hint failures
  }
}
