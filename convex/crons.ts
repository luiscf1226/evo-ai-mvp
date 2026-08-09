import { cronJobs } from 'convex/server';

import { internal } from './_generated/api';

const crons = cronJobs();

/** Sweep pending-mission, streak-risk, and weekly-summary push windows hourly. */
crons.interval(
  'notification-reminder-sweep',
  { hours: 1 },
  internal.notifications.runReminderSweep,
  {},
);

export default crons;
