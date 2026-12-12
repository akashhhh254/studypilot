import type {
  PreferredTimeSlot,
  StudySession,
  Subject,
  SyllabusTopic,
  UnscheduledTopicNotice,
} from '../types/models';

export interface PlannerInput {
  userId: string;
  subjects: Subject[];
  topics: SyllabusTopic[];
  existingSessions: StudySession[];
  dailyHours: number;
  preferredTimeSlot: PreferredTimeSlot;
  startDate: string; // YYYY-MM-DD
  horizonDays: number;
  subjectFilterIds?: string[];
  includeBreaks?: boolean;
  includeRevisions?: boolean;
}

export interface PlannerResult {
  generatedSessions: StudySession[];
  unscheduled: UnscheduledTopicNotice[];
  totalPlannedMinutes: number;
  daysUsed: number;
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToDateStr(dateStr: string, offset: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + offset);
  return formatDate(d);
}

function daysBetween(startStr: string, endStr: string): number {
  const start = parseLocalDate(startStr).getTime();
  const end = parseLocalDate(endStr).getTime();
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function slotStartMinute(slot: PreferredTimeSlot): number {
  switch (slot) {
    case 'morning':
      return 8 * 60;
    case 'afternoon':
      return 13 * 60 + 30;
    case 'evening':
      return 18 * 60;
    case 'flexible':
    default:
      return 10 * 60;
  }
}

function minutesToHHMM(totalMinutes: number): string {
  const clamped = Math.min(Math.max(totalMinutes, 0), 23 * 60 + 45);
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function makePlanId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateSmartStudyPlan(input: PlannerInput): PlannerResult {
  const {
    userId,
    subjects,
    topics,
    existingSessions,
    dailyHours,
    preferredTimeSlot,
    startDate,
    horizonDays,
    subjectFilterIds,
    includeBreaks = true,
    includeRevisions = true,
  } = input;

  const subjectMap = new Map<string, Subject>(subjects.map((s) => [s.id, s]));
  const dailyCapacity = Math.max(30, Math.round(dailyHours * 60));

  const lockedTopicIds = new Set<string>(
    existingSessions
      .filter((s) => s.topicId && (s.status === 'completed' || s.isManual))
      .map((s) => s.topicId as string)
  );

  const pendingTopics = topics.filter((t) => {
    if (t.status === 'completed') return false;
    if (lockedTopicIds.has(t.id)) return false;
    if (subjectFilterIds && subjectFilterIds.length > 0 && !subjectFilterIds.includes(t.subjectId)) {
      return false;
    }
    return subjectMap.has(t.subjectId);
  });

  const priorityScore = { high: 30, medium: 18, low: 8 } as const;
  const difficultyScore = { hard: 14, moderate: 8, easy: 3 } as const;

  const scoredTopics = [...pendingTopics].sort((a, b) => {
    const subjA = subjectMap.get(a.subjectId)!;
    const subjB = subjectMap.get(b.subjectId)!;

    const examDaysA = subjA.examDate ? Math.max(0, daysBetween(startDate, subjA.examDate)) : 90;
    const examDaysB = subjB.examDate ? Math.max(0, daysBetween(startDate, subjB.examDate)) : 90;

    const urgencyA = Math.max(0, 60 - examDaysA) * 1.6;
    const urgencyB = Math.max(0, 60 - examDaysB) * 1.6;

    const scoreA =
      urgencyA +
      priorityScore[subjA.priority] +
      priorityScore[a.priority] +
      difficultyScore[a.difficulty];

    const scoreB =
      urgencyB +
      priorityScore[subjB.priority] +
      priorityScore[b.priority] +
      difficultyScore[b.difficulty];

    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.title.localeCompare(b.title);
  });

  const preservedSessions = existingSessions.filter(
    (s) => s.status === 'completed' || s.isManual || s.date < startDate
  );

  // Track occupied intervals [startMin, endMin] per date to strictly prevent overlap
  const dayUsedMinutes = new Map<string, number>();
  const dayLastEndMinute = new Map<string, number>();
  const baseStartMin = slotStartMinute(preferredTimeSlot);

  for (const s of preservedSessions) {
    dayUsedMinutes.set(s.date, (dayUsedMinutes.get(s.date) ?? 0) + s.durationMinutes);
    const [hh, mm] = s.startTime.split(':').map(Number);
    const end = (hh || 0) * 60 + (mm || 0) + s.durationMinutes;
    dayLastEndMinute.set(s.date, Math.max(dayLastEndMinute.get(s.date) ?? baseStartMin, end));
  }

  const daysList: string[] = [];
  for (let i = 0; i < horizonDays; i++) {
    daysList.push(addDaysToDateStr(startDate, i));
  }

  const generatedSessions: StudySession[] = [];
  const unscheduled: UnscheduledTopicNotice[] = [];

  for (const topic of scoredTopics) {
    const subj = subjectMap.get(topic.subjectId)!;
    const examCutoff = subj.examDate && subj.examDate >= startDate ? subj.examDate : null;
    // Allocate +20% extra buffer for hard topics
    const baseMins = Math.max(15, topic.estimatedMinutes);
    let remainingMinutes = topic.difficulty === 'hard' ? Math.round(baseMins * 1.2) : baseMins;
    let partIndex = 1;
    let scheduledAll = false;

    for (const day of daysList) {
      if (examCutoff && day > examCutoff) break;

      const used = dayUsedMinutes.get(day) ?? 0;
      const available = dailyCapacity - used;
      if (available < 25 && remainingMinutes >= 25) continue;
      if (available <= 0) continue;

      const blockMinutes = Math.min(remainingMinutes, available, 90);
      const cursorStart = Math.max(baseStartMin + used, dayLastEndMinute.get(day) ?? baseStartMin);

      generatedSessions.push({
        id: makePlanId('plan'),
        userId,
        subjectId: topic.subjectId,
        topicId: topic.id,
        title:
          blockMinutes < remainingMinutes || partIndex > 1
            ? `${topic.title} (Part ${partIndex})`
            : topic.title,
        date: day,
        startTime: minutesToHHMM(cursorStart),
        durationMinutes: blockMinutes,
        sessionType: 'study',
        status: 'scheduled',
        isManual: false,
      });

      let newEnd = cursorStart + blockMinutes;
      let newUsed = used + blockMinutes;

      // Insert a short 10-min break if the study block was >= 50 min and capacity remains
      if (includeBreaks && blockMinutes >= 50 && dailyCapacity - newUsed >= 25) {
        generatedSessions.push({
          id: makePlanId('brk'),
          userId,
          subjectId: topic.subjectId,
          title: 'Short Rest & Recall Break',
          date: day,
          startTime: minutesToHHMM(newEnd),
          durationMinutes: 10,
          sessionType: 'break',
          status: 'scheduled',
          isManual: false,
        });
        newEnd += 10;
        newUsed += 10;
      }

      dayUsedMinutes.set(day, newUsed);
      dayLastEndMinute.set(day, newEnd);
      remainingMinutes -= blockMinutes;
      partIndex += 1;

      if (remainingMinutes <= 0) {
        scheduledAll = true;
        break;
      }
    }

    if (!scheduledAll && remainingMinutes > 0) {
      unscheduled.push({
        topicId: topic.id,
        subjectId: topic.subjectId,
        title: topic.title,
        estimatedMinutes: remainingMinutes,
        reason: examCutoff
          ? `Not enough daily hours before ${subj.code || subj.name} exam on ${examCutoff}.`
          : `Exceeds ${horizonDays}-day capacity at ${dailyHours}h/day.`,
      });
    }
  }

  // Schedule due revision blocks if enabled
  if (includeRevisions) {
    const revisionTopics = topics.filter(
      (t) => t.markedForRevision && (!subjectFilterIds?.length || subjectFilterIds.includes(t.subjectId))
    );
    for (const rev of revisionTopics.slice(0, 6)) {
      for (const day of daysList) {
        const used = dayUsedMinutes.get(day) ?? 0;
        if (dailyCapacity - used < 25) continue;
        const cursorStart = Math.max(baseStartMin + used, dayLastEndMinute.get(day) ?? baseStartMin);
        generatedSessions.push({
          id: makePlanId('rev'),
          userId,
          subjectId: rev.subjectId,
          topicId: rev.id,
          title: `Revision: ${rev.title}`,
          date: day,
          startTime: minutesToHHMM(cursorStart),
          durationMinutes: 25,
          sessionType: 'revision',
          status: 'scheduled',
          isManual: false,
        });
        dayUsedMinutes.set(day, used + 25);
        dayLastEndMinute.set(day, cursorStart + 25);
        break;
      }
    }
  }

  const studyAndRev = generatedSessions.filter((s) => s.sessionType !== 'break');
  const daysUsed = new Set(studyAndRev.map((s) => s.date)).size;
  const totalPlannedMinutes = studyAndRev.reduce((acc, s) => acc + s.durationMinutes, 0);

  return {
    generatedSessions,
    unscheduled,
    totalPlannedMinutes,
    daysUsed,
  };
}
