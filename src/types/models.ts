export type PriorityLevel = 'low' | 'medium' | 'high';
export type DifficultyLevel = 'easy' | 'moderate' | 'hard';
export type TopicStatus = 'pending' | 'completed';
export type AssignmentStatus = 'pending' | 'in_progress' | 'completed';
export type StudySessionStatus = 'scheduled' | 'completed' | 'skipped';
export type StudySessionType = 'study' | 'revision' | 'break' | 'focus';
export type CalendarEventType = 'exam' | 'assignment' | 'study' | 'revision' | 'custom';
export type PreferredTimeSlot = 'morning' | 'afternoon' | 'evening' | 'flexible';

export type SubjectColorToken =
  | 'blue'
  | 'slate'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'indigo'
  | 'teal';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  educationLevel?: string;
  courseOrClass?: string;
  institution?: string;
  semesterOrYear?: string;
  dailyStudyHours?: number;
  weeklyStudyGoalHours?: number;
  subjectTargetPercent?: number;
  preferredTimeSlot?: PreferredTimeSlot;
  studyGoals?: string;
  onboardingCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Subject {
  id: string;
  userId: string;
  name: string;
  code?: string;
  description?: string;
  goal?: string;
  colorToken: SubjectColorToken;
  iconName?: string;
  priority: PriorityLevel;
  examDate?: string; // YYYY-MM-DD
  targetHours: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SyllabusTopic {
  id: string;
  userId: string;
  subjectId: string;
  chapterName: string;
  title: string;
  subtopics?: string[];
  estimatedMinutes: number;
  priority: PriorityLevel;
  difficulty: DifficultyLevel;
  targetDate?: string;
  status: TopicStatus;
  markedForRevision: boolean;
  revisionStage: number;
  nextRevisionDate?: string;
  lastRevisedAt?: string;
  completedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssignmentTask {
  id: string;
  userId: string;
  subjectId?: string;
  title: string;
  description?: string;
  dueDate: string; // YYYY-MM-DD
  priority: PriorityLevel;
  status: AssignmentStatus;
  completedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  type: CalendarEventType;
  subjectId?: string;
  description?: string;
  reminderMinutes?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NoteRecord {
  id: string;
  userId: string;
  subjectId?: string;
  title: string;
  content: string;
  tags?: string[];
  hasPdf: boolean;
  fileName?: string;
  fileSize?: number;
  pageCount?: number;
  mimeType?: string;
  description?: string;
  storagePath?: string;
  storageMode?: 'indexeddb' | 'firebase-storage';
  uploadedAt?: string;
  lastOpenedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizRecord {
  id: string;
  userId: string;
  subjectId?: string;
  topicName: string;
  difficulty?: DifficultyLevel;
  tags?: string[];
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  subjectId?: string;
  topicName: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  createdAt?: unknown;
}

export interface MockTest {
  id: string;
  userId: string;
  subjectId?: string;
  subjectName?: string;
  title: string;
  instructions?: string;
  durationMinutes: number;
  totalQuestions: number;
  marksPerCorrect: number;
  negativeMarks: number;
  totalMarks: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MockQuestion {
  id: string;
  userId: string;
  testId: string;
  subjectId?: string;
  topicName: string;
  difficulty: DifficultyLevel;
  tags?: string[];
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  orderIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MockAnswerEntry {
  questionId: string;
  topicName: string;
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  markedForReview: boolean;
}

export interface MockTestAttempt {
  id: string;
  userId: string;
  testId: string;
  testTitle: string;
  subjectId?: string;
  subjectName?: string;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  score: number;
  totalMarks: number;
  percentage: number;
  accuracy: number;
  durationSeconds: number;
  answers: MockAnswerEntry[];
  createdAt?: unknown;
}

export interface Flashcard {
  id: string;
  userId: string;
  subjectId?: string;
  front: string;
  back: string;
  nextReviewDate: string; // YYYY-MM-DD
  confidence: 'hard' | 'good' | 'easy';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  subjectId?: string;
  subjectName: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent';
  targetPercent: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GradeRecord {
  id: string;
  userId: string;
  subjectId?: string;
  subjectName: string;
  examTitle: string;
  examDate: string; // YYYY-MM-DD
  marksObtained: number;
  maxMarks: number;
  gradeLabel?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseRecord {
  id: string;
  userId: string;
  title: string;
  category: 'tuition' | 'exam' | 'books' | 'hostel' | 'other';
  amount: number;
  status: 'paid' | 'pending';
  dueDate?: string;
  paymentDate?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudySession {
  id: string;
  userId: string;
  subjectId?: string;
  topicId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  sessionType: StudySessionType;
  status: StudySessionStatus;
  isManual: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UnscheduledTopicNotice {
  topicId: string;
  subjectId: string;
  title: string;
  estimatedMinutes: number;
  reason: string;
}
