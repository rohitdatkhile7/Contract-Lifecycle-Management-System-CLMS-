import cron, { ScheduledTask } from 'node-cron';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { notificationsService } from '../modules/notifications/notifications.service';
import { tasksService } from '../modules/tasks/tasks.service';

let reminderTask: ScheduledTask | null = null;

export function startBackgroundJobs(): void {
  if (!env.ENABLE_BACKGROUND_JOBS) {
    logger.info('Background jobs disabled by configuration');
    return;
  }

  if (!cron.validate(env.REMINDER_CRON_EXPRESSION)) {
    logger.warn('Invalid REMINDER_CRON_EXPRESSION, falling back to hourly', {
      expression: env.REMINDER_CRON_EXPRESSION,
    });
  }

  const expr = cron.validate(env.REMINDER_CRON_EXPRESSION)
    ? env.REMINDER_CRON_EXPRESSION
    : '0 * * * *';

  reminderTask = cron.schedule(expr, async () => {
    try {
      await notificationsService.runExpirationReminderSweep();
      await tasksService.markOverdueSweep();
    } catch (err) {
      logger.error('Scheduled background sweep failed', { err });
    }
  });

  // Run initial sweep 10 seconds after startup
  setTimeout(() => {
    notificationsService.runExpirationReminderSweep().catch((err) => {
      logger.error('Initial expiration reminder sweep failed', { err });
    });
    tasksService.markOverdueSweep().catch((err) => {
      logger.error('Initial overdue task sweep failed', { err });
    });
  }, 10_000).unref();

  logger.info('Background jobs started', { reminderCron: expr });
}

export function stopBackgroundJobs(): void {
  if (reminderTask) {
    reminderTask.stop();
    reminderTask = null;
  }
}
