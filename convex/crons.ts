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

/** Dashboard de admin: foto de hoy y ayer (convex/adminAdapter.ts). */
crons.hourly('admin-dashboard-rollup', { minuteUTC: 7 }, internal.adminAdapter.rollupRecent);

/** Diagnóstico y costo del kit de admin: 90 días. */
crons.daily('admin-kit-purge', { hourUTC: 6, minuteUTC: 20 }, internal.adminAdapter.purgeOld);

export default crons;
