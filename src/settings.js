// ─────────────────────────────────────────────────────────────
// SETTINGS: every amount and rule number lives here, and only here.
//
// To change a rate (for example once per term, by agreement),
// change the number below and save. Nothing else needs editing.
// The calculation code reads these values; it never has its own numbers.
//
// Later, Dad's Settings screen can override these values. These are the
// defaults the app starts with.
// ─────────────────────────────────────────────────────────────

export const DEFAULT_SETTINGS = {
  // The loan
  startBalance: 1600,        // € still to pay after the €400 deposit
  startDate: '2026-12-21',   // first chore day, a Monday (loan signed Sun 20 Dec 2026)
  timeZone: 'Europe/Amsterdam',

  // Chores
  chores: {
    allMealsPerDay: 1,       // € for a day with breakfast, lunch AND dinner ticked
    roomTidy: 3,             // € when Dad confirms the room is tidy on Sunday
    laundry: 3,              // € when Dad confirms the laundry is done and folded on Sunday
    weekStreakBonus: 5,      // € extra for a full week (7 days all meals + every Sunday check)
    bigStreakBonus: 15,      // € extra when the streak counter reaches bigStreakWeeks
    bigStreakWeeks: 4,       // full weeks in a row needed for the big bonus
    ownIdeaMin: 2,           // lowest € Dad can give for an "own idea" job
    ownIdeaMax: 5,           // highest € Dad can give for an "own idea" job
    unconfirmedWeeksAllowed: 1, // weeks in a row that can go unconfirmed before the streak resets
  },

  // The checks Dad does on Sunday. Each pays the € found under "chores"
  // with the name in payKey, and ALL of them are needed for the full-week
  // streak. To add one: add a line here and its amount under "chores".
  weeklyChecks: [
    { id: 'room', icon: '🛏️', label: 'Room tidy', question: 'Is the room tidy?', payKey: 'roomTidy' },
    { id: 'laundry', icon: '🧺', label: 'Laundry done and folded', question: 'Is the laundry done and folded?', payKey: 'laundry' },
  ],

  // Grades from the official school report (scale 1–8).
  // Read from the top down: the first line whose "minGrade" is reached pays.
  grades: {
    payTable: [
      { minGrade: 7, pay: 100 },
      { minGrade: 6, pay: 50 },
      { minGrade: 5, pay: 15 },
      // anything lower pays €0
    ],
    levelUpBonus: 25,        // € extra per subject that went up since the last report
  },

  // Grades before the first report, so the first report can get level-up
  // bonuses too. Add subjects as  name: grade,
  startingGrades: {
    maths: 4.5,
  },

  // Dad's PIN for the Sunday check, Report and Settings screens.
  // Change it in the app (Dad → Settings). This is only the first PIN.
  dadPin: '1234',

  // Weeks in a row with €0 paid → what happens
  zeroWeeks: {
    warningAt: 1,            // "Let's talk"
    noWifiAt: 2,             // no Wi-Fi after school until 6 pm
    takeBackAt: 4,           // Dad takes the computer back
    paidWeeksToRecover: 2,   // after No Wi-Fi / take-back: paid weeks in a row until the
                             // "be careful" warning goes away (1 paid week ends the sanction)
  },

  // Ideas shown to Damien on the "Own idea" screen
  ownIdeaExamples: [
    'Put things away in their proper place',
    'Clean the toilet when it is dirty',
    'Vacuum the floor when it is dirty',
    'Take out the trash when it is full',
    'Take out the plastic recycling when it is full',
    'Put the dishes away before Dad wakes up',
  ],
};
