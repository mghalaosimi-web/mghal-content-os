import crypto from 'node:crypto';
import { ContentStorage } from '@/modules/content/storage';
import { AIContentGenerator } from '@/modules/content/ai-generator';
import { ImageRenderer } from '@/modules/media/image-renderer';
import type { PlatformType } from '@/types';
import type {
  AutomationRule,
  ScheduledPublishJob,
  AgentAutonomousRunResult,
} from './types';

const DEFAULT_RULE_ID = 'rule-mghal-daily';
const DEFAULT_TIMEZONE = 'Asia/Aden';
const TIME_SLOT_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/**
 * Validates that a timezone string is a recognized IANA timezone identifier.
 */
export function assertValidTimezone(timezone: string): string {
  const trimmed = timezone?.trim();
  if (!trimmed) {
    throw new Error('المنطقة الزمنية مطلوبة (مثال: Asia/Aden).');
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return trimmed;
  } catch {
    throw new Error(`المنطقة الزمنية غير صالحة: ${trimmed}`);
  }
}

/**
 * Validates an HH:mm 24-hour time slot string.
 */
export function parseTimeSlot(slot: string): { hour: number; minute: number; normalized: string } {
  const trimmed = slot?.trim();
  const match = TIME_SLOT_REGEX.exec(trimmed);
  if (!match) {
    throw new Error(`تنسيق الوقت غير صالح: "${slot}". يجب أن يكون بصيغة HH:mm (مثال 21:00).`);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return { hour, minute, normalized: `${match[1]}:${match[2]}` };
}

function getZonedDateParts(date: Date, timeZone: string): ZonedDateParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year ?? 1970,
    month: map.month ?? 1,
    day: map.day ?? 1,
    hour: (map.hour ?? 0) % 24,
    minute: map.minute ?? 0,
    second: map.second ?? 0,
  };
}

/**
 * Computes the UTC offset in milliseconds for an instant in a target IANA timezone.
 * Positive offset means local time is ahead of UTC (e.g. Asia/Aden = +3h = +10800000ms).
 */
function getTimezoneOffsetMs(utcDate: Date, timeZone: string): number {
  const parts = getZonedDateParts(utcDate, timeZone);
  const asUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    0
  );
  const flooredUtcMs = Math.floor(utcDate.getTime() / 1000) * 1000;
  return asUtcMs - flooredUtcMs;
}

/**
 * Converts a wall-clock date/time in an IANA timezone to the corresponding UTC Date.
 * Performs two-pass offset convergence to handle DST transitions accurately.
 */
function zonedWallClockToUtcDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  const targetLocalUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const offsetMs = getTimezoneOffsetMs(new Date(targetLocalUtcMs), timeZone);
  let candidateMs = targetLocalUtcMs - offsetMs;
  const secondOffsetMs = getTimezoneOffsetMs(new Date(candidateMs), timeZone);
  if (secondOffsetMs !== offsetMs) {
    candidateMs = targetLocalUtcMs - secondOffsetMs;
  }
  return new Date(candidateMs);
}

function addCalendarDays(
  year: number,
  month: number,
  day: number,
  daysToAdd: number
): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + daysToAdd));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export class AutonomousScheduler {
  private static tickInProgress = false;

  /**
   * Generates deterministic SHA-256 idempotency key to prevent duplicate publishing jobs.
   */
  static generateIdempotencyKey(
    contentItemId: string,
    platform: PlatformType,
    scheduledTime: string
  ): string {
    return crypto
      .createHash('sha256')
      .update(`${contentItemId.trim()}:${platform.trim()}:${scheduledTime.trim()}`)
      .digest('hex');
  }

  /**
   * Deterministically calculates the next upcoming run time (ISO UTC) for daily HH:mm slots
   * in the target IANA timezone (default: Asia/Aden). Never relies on host-local timezone.
   */
  static calculateNextRunTime(
    times: string[],
    timezone = DEFAULT_TIMEZONE,
    now: Date = new Date()
  ): string {
    const validTimezone = assertValidTimezone(timezone);

    if (!times || times.length === 0) {
      return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    }

    const parsedSlots = times.map(parseTimeSlot);
    const uniqueSorted = Array.from(
      new Map(parsedSlots.map((s) => [s.normalized, s])).values()
    ).sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));

    const localNow = getZonedDateParts(now, validTimezone);
    const currentTotalMinutes = localNow.hour * 60 + localNow.minute;

    // Pick the earliest slot strictly after the current local minute on the current local calendar day
    for (const slot of uniqueSorted) {
      const slotMinutes = slot.hour * 60 + slot.minute;
      if (slotMinutes > currentTotalMinutes) {
        const candidate = zonedWallClockToUtcDate(
          localNow.year,
          localNow.month,
          localNow.day,
          slot.hour,
          slot.minute,
          validTimezone
        );
        if (candidate.getTime() > now.getTime()) {
          return candidate.toISOString();
        }
      }
    }

    // Otherwise, roll over to the first slot on the next local calendar day
    const firstSlot = uniqueSorted[0]!;
    const tomorrow = addCalendarDays(localNow.year, localNow.month, localNow.day, 1);
    const nextDayCandidate = zonedWallClockToUtcDate(
      tomorrow.year,
      tomorrow.month,
      tomorrow.day,
      firstSlot.hour,
      firstSlot.minute,
      validTimezone
    );

    return nextDayCandidate.toISOString();
  }

  /**
   * Retrieves the active automation rule agreement or initializes default.
   */
  static getActiveRule(): AutomationRule {
    const rules = ContentStorage.getAutomationRules();
    const active = rules.find((r) => r.isEnabled) || rules[0];

    if (active) {
      return active;
    }

    const defaultRule: AutomationRule = {
      id: DEFAULT_RULE_ID,
      name: 'اتفاقية الجدولة الذاتية اليومية لـ M.GH.AL',
      isEnabled: true,
      cronOrTimes: ['21:00'],
      timezone: DEFAULT_TIMEZONE,
      topicsPool: [
        'الصبر والاستمرارية في بناء المهارات',
        'قاعدة الـ 20 دقيقة اليومية لإتقان أي مهارة',
        'عقلية الوفرة والتركيز على الإنجاز اليومي',
        'الانضباط الهادئ يتغلب على الحماس المؤقت',
        'كيف تحول الأخطاء إلى دروس نجاح قادمة',
        'بناء الهوية الرقمية الرصينة وصناعة الأثر',
      ],
      targetPlatforms: ['FACEBOOK', 'INSTAGRAM', 'TIKTOK'],
      approvalPolicy: 'REQUIRE_APPROVAL',
      lastRunAt: null,
      nextRunAt: this.calculateNextRunTime(['21:00'], DEFAULT_TIMEZONE),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    ContentStorage.saveAutomationRule(defaultRule);
    return defaultRule;
  }

  /**
   * Updates or saves an automation schedule agreement.
   */
  static saveRule(updates: Partial<AutomationRule>): AutomationRule {
    const current = this.getActiveRule();
    const times = updates.cronOrTimes ?? current.cronOrTimes;
    const timezone = assertValidTimezone(updates.timezone || current.timezone || DEFAULT_TIMEZONE);

    // Validate all times upfront
    times.forEach(parseTimeSlot);

    // Strictly ensure WHATSAPP is never in platforms
    const rawPlatforms = updates.targetPlatforms || current.targetPlatforms;
    const cleanPlatforms: PlatformType[] = rawPlatforms.filter(
      (p) => p === 'FACEBOOK' || p === 'INSTAGRAM' || p === 'TIKTOK'
    );

    const updatedRule: AutomationRule = {
      ...current,
      ...updates,
      cronOrTimes: times,
      timezone,
      targetPlatforms: cleanPlatforms.length > 0 ? cleanPlatforms : ['FACEBOOK', 'INSTAGRAM', 'TIKTOK'],
      nextRunAt: this.calculateNextRunTime(times, timezone),
      updatedAt: new Date().toISOString(),
    };

    ContentStorage.saveAutomationRule(updatedRule);

    void ContentStorage.recordAudit({
      action: 'AUTOMATION_RULE_UPDATED',
      entityType: 'AutomationRule',
      entityId: updatedRule.id,
      status: 'SUCCESS',
      metadata: {
        cronOrTimes: updatedRule.cronOrTimes,
        timezone: updatedRule.timezone,
        approvalPolicy: updatedRule.approvalPolicy,
        targetPlatforms: updatedRule.targetPlatforms,
        isEnabled: updatedRule.isEnabled,
        nextRunAt: updatedRule.nextRunAt,
      },
    });

    return updatedRule;
  }

  /**
   * Executes a full autonomous generation, visual rendering, and scheduling cycle.
   * Protected by an in-process execution lock to prevent concurrent duplicate ticks.
   */
  static async runAutonomousTick(force = false): Promise<AgentAutonomousRunResult> {
    if (this.tickInProgress) {
      throw new Error('دورة الجدولة الذاتية قيد التنفيذ حالياً. يرجى الانتظار حتى اكتمالها.');
    }

    this.tickInProgress = true;
    const startTime = Date.now();

    try {
      const rule = this.getActiveRule();

      if (!rule.isEnabled && !force) {
        throw new Error('قاعدة الأتمتة معطلة حالياً. فعّلها أو استخدم التشغيل الفوري.');
      }

      const pool =
        rule.topicsPool && rule.topicsPool.length > 0
          ? rule.topicsPool
          : [
              'الصبر والاستمرارية في بناء المهارات',
              'الانضباط الهادئ والتراكم اليومي',
              'عقلية النمو ومواجهة التحديات',
            ];

      const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
      const selectedTopic = pool[dayIndex % pool.length] ?? pool[0] ?? 'الاستمرارية في بناء المهارات';

      const generated = await AIContentGenerator.generate({
        topic: selectedTopic,
        contentType: 'MOTIVATIONAL',
        tone: 'ملهم، عميق، وعملي',
        saveToDatabase: true,
      });

      const contentItemId = generated.contentItemId || `item-auto-${Date.now()}`;
      const targetStatus = rule.approvalPolicy === 'AUTO_PUBLISH' ? 'SCHEDULED' : 'PENDING_APPROVAL';

      await ContentStorage.updateStatus(contentItemId, targetStatus);

      const renderResult = await ImageRenderer.renderAndSave({
        id: contentItemId,
        title: generated.content.title,
        subtitle: generated.content.brief,
        aspectRatio: '1:1',
        theme: 'emerald-dark',
        brandWatermark: 'M.GH.AL STUDIO',
        categoryTag: 'أتمتة الذكاء الاصطناعي',
      });

      const mediaAsset = await ContentStorage.addMediaAsset({
        contentItemId,
        mediaType: 'IMAGE',
        storageKey: renderResult.storageKey,
        mediaUrl: renderResult.publicUrl,
        mimeType: 'image/png',
        metadata: {
          width: renderResult.width,
          height: renderResult.height,
          sizeBytes: renderResult.sizeBytes,
          aspectRatio: renderResult.aspectRatio,
          theme: renderResult.theme,
          filename: renderResult.filename,
          title: generated.content.title,
          subtitle: generated.content.brief,
          automated: true,
        },
      });

      const scheduledTime = rule.nextRunAt || this.calculateNextRunTime(rule.cronOrTimes, rule.timezone);
      const targetPlatforms = rule.targetPlatforms || ['FACEBOOK', 'INSTAGRAM', 'TIKTOK'];
      const createdJobs: ScheduledPublishJob[] = [];
      const idempotencyKeys: string[] = [];

      for (const platform of targetPlatforms) {
        const idempotencyKey = this.generateIdempotencyKey(contentItemId, platform, scheduledTime);
        idempotencyKeys.push(idempotencyKey);

        const existingJob = ContentStorage.getScheduledJobByIdempotencyKey(idempotencyKey);
        if (existingJob) {
          createdJobs.push(existingJob);
          continue;
        }

        const job: ScheduledPublishJob = {
          id: `job-${Date.now()}-${platform.toLowerCase()}`,
          contentItemId,
          platform,
          scheduledTime,
          status: rule.approvalPolicy === 'AUTO_PUBLISH' ? 'SCHEDULED' : 'PENDING_APPROVAL',
          idempotencyKey,
          executedAt: null,
          ruleId: rule.id,
          createdAt: new Date().toISOString(),
        };

        ContentStorage.addScheduledJob(job);
        createdJobs.push(job);

        await ContentStorage.updateVariant(contentItemId, platform, {
          status: rule.approvalPolicy === 'AUTO_PUBLISH' ? 'SCHEDULED' : 'READY_FOR_REVIEW',
        });
      }

      const nowIso = new Date().toISOString();
      const nextRun = this.calculateNextRunTime(rule.cronOrTimes, rule.timezone);
      const updatedRule = this.saveRule({
        lastRunAt: nowIso,
        nextRunAt: nextRun,
      });

      const durationMs = Date.now() - startTime;

      await ContentStorage.recordAudit({
        action: 'AUTONOMOUS_CYCLE_EXECUTED',
        entityType: 'AutomationRule',
        entityId: updatedRule.id,
        status: 'SUCCESS',
        durationMs,
        metadata: {
          topic: selectedTopic,
          contentItemId,
          mediaAssetId: mediaAsset.id,
          imageUrl: renderResult.publicUrl,
          policy: updatedRule.approvalPolicy,
          timezone: updatedRule.timezone,
          scheduledTime,
          targetPlatforms,
          idempotencyKeys,
          jobsScheduled: createdJobs.length,
        },
      });

      return {
        rule: updatedRule,
        contentItem: {
          id: contentItemId,
          title: generated.content.title,
          topic: selectedTopic,
          status: targetStatus,
        },
        mediaAsset: {
          id: mediaAsset.id,
          publicUrl: renderResult.publicUrl,
          width: renderResult.width,
          height: renderResult.height,
          sizeBytes: renderResult.sizeBytes,
        },
        scheduledJobs: createdJobs,
        idempotencyKeys,
        durationMs,
      };
    } finally {
      this.tickInProgress = false;
    }
  }
}
