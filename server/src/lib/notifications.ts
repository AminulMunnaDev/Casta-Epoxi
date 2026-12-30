import { redis } from './redis.js';

const QUEUE_KEY = 'casta:notifications:queue';
const LOG_KEY = 'casta:notifications:log';

export interface NotificationJob {
  id: string;
  type: 'NEW_QUOTE_ADMIN' | 'QUOTE_STATUS_CUSTOMER';
  to: string;
  subject: string;
  text: string;
  createdAt: string;
}

export async function enqueueNotification(job: Omit<NotificationJob, 'id' | 'createdAt'>): Promise<void> {
  const fullJob: NotificationJob = {
    ...job,
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  try {
    await redis.rpush(QUEUE_KEY, JSON.stringify(fullJob));
    void drainNotificationQueue();
  } catch (err) {
    console.error('[Notifications] failed to enqueue:', err);
  }
}

let draining = false;

export async function drainNotificationQueue(): Promise<void> {
  if (draining) return;
  draining = true;

  try {
    while (true) {
      const raw = await redis.lpop(QUEUE_KEY);
      if (!raw) break;

      const job = JSON.parse(raw) as NotificationJob;
      await deliverNotification(job);
    }
  } catch (err) {
    console.error('[Notifications] drain error:', err);
  } finally {
    draining = false;
  }
}

async function deliverNotification(job: NotificationJob): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Casta Studio <quotes@casta.studio>';
  let mode: 'resend' | 'console' = 'console';

  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [job.to],
          subject: job.subject,
          text: job.text,
        }),
      });
      if (res.ok) {
        mode = 'resend';
      } else {
        const body = await res.text();
        console.error('[Notifications] Resend error:', res.status, body);
      }
    } catch (err) {
      console.error('[Notifications] Resend fetch failed:', err);
    }
  }

  if (mode === 'console') {
    console.log(`[Notification:${job.type}] To: ${job.to} | Subject: ${job.subject}`);
  }

  // Persist last 50 notification records in Redis for observability
  await redis.lpush(
    LOG_KEY,
    JSON.stringify({ ...job, deliveredVia: mode, deliveredAt: new Date().toISOString() })
  );
  await redis.ltrim(LOG_KEY, 0, 49);
}

export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
