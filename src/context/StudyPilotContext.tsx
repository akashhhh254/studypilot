import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { deletePdfBlob } from '../db/pdfBlobStore';
import { checkAiAvailability } from '../services/aiService';
import { validateAndParsePdf } from '../services/pdfService';
import { deletePdfBinary, startPdfBinaryPersist } from '../services/pdfStorageService';
import type {
  AssignmentTask,
  AttendanceRecord,
  CalendarEvent,
  ExpenseRecord,
  Flashcard,
  GradeRecord,
  MockQuestion,
  MockTest,
  MockTestAttempt,
  NoteRecord,
  PreferredTimeSlot,
  QuizAttempt,
  QuizRecord,
  StudySession,
  Subject,
  SyllabusTopic,
  UserProfile,
} from '../types/models';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface OnboardingPayload {
  fullName: string;
  educationLevel?: string;
  courseOrClass?: string;
  institution?: string;
  semesterOrYear?: string;
  dailyStudyHours: number;
  preferredTimeSlot: PreferredTimeSlot;
  studyGoals?: string;
  initialSubjects?: Array<{ name: string; code?: string; examDate?: string }>;
}

export interface UploadPdfOptions {
  subjectId?: string;
  title?: string;
  description?: string;
  tags?: string[];
  onProgress?: (percent: number) => void;
  registerCancel?: (cancelFn: () => void) => void;
}

export interface UploadPdfResult {
  note: NoteRecord;
  cloudFallbackWarning?: string;
}

interface StudyPilotContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileReady: boolean;
  dataLoading: boolean;
  aiAvailable: boolean;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Auth
  loginWithGoogle: () => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;

  // Profile & Onboarding
  completeOnboarding: (payload: OnboardingPayload) => Promise<void>;
  updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;

  // Data Collections
  subjects: Subject[];
  topics: SyllabusTopic[];
  tasks: AssignmentTask[];
  events: CalendarEvent[];
  notes: NoteRecord[];
  quizzes: QuizRecord[];
  quizAttempts: QuizAttempt[];
  mockTests: MockTest[];
  mockQuestions: MockQuestion[];
  mockAttempts: MockTestAttempt[];
  flashcards: Flashcard[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  expenses: ExpenseRecord[];
  studySessions: StudySession[];

  // Subjects CRUD
  addSubject: (data: Omit<Subject, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<Subject>;
  updateSubject: (subject: Subject) => Promise<void>;
  deleteSubject: (subjectId: string) => Promise<void>;

  // Topics CRUD
  addTopic: (data: Omit<SyllabusTopic, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<SyllabusTopic>;
  updateTopic: (topic: SyllabusTopic) => Promise<void>;
  toggleTopicStatus: (topic: SyllabusTopic) => Promise<void>;
  deleteTopic: (topicId: string) => Promise<void>;

  // Tasks (Assignments) CRUD
  addTask: (data: Omit<AssignmentTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTask: (task: AssignmentTask) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;

  // Calendar Events CRUD
  addEvent: (data: Omit<CalendarEvent, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateEvent: (event: CalendarEvent) => Promise<void>;
  deleteEvent: (eventId: string) => Promise<void>;

  // Notes & PDF Library CRUD
  createTextNote: (data: { title: string; subjectId?: string; content: string; tags?: string[] }) => Promise<NoteRecord | undefined>;
  updateNote: (note: NoteRecord) => Promise<void>;
  markNoteOpened: (noteId: string) => Promise<void>;
  uploadPdfNote: (file: File, options?: UploadPdfOptions) => Promise<UploadPdfResult>;
  deleteNote: (noteId: string) => Promise<void>;

  // Quizzes & Attempts
  addQuizQuestion: (data: Omit<QuizRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateQuizQuestion: (quiz: QuizRecord) => Promise<void>;
  addQuizQuestionsBatch: (items: Omit<QuizRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]) => Promise<void>;
  deleteQuizQuestion: (quizId: string) => Promise<void>;
  recordQuizAttempt: (attempt: Omit<QuizAttempt, 'id' | 'userId' | 'createdAt'>) => Promise<QuizAttempt>;

  // Mock Tests, Questions & Attempts
  addMockTest: (data: Omit<MockTest, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<MockTest>;
  updateMockTest: (test: MockTest) => Promise<void>;
  deleteMockTest: (testId: string) => Promise<void>;
  addMockQuestion: (data: Omit<MockQuestion, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<MockQuestion>;
  addMockQuestionsBatch: (items: Omit<MockQuestion, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]) => Promise<void>;
  updateMockQuestion: (question: MockQuestion) => Promise<void>;
  deleteMockQuestion: (questionId: string) => Promise<void>;
  recordMockAttempt: (attempt: Omit<MockTestAttempt, 'id' | 'userId' | 'createdAt'>) => Promise<MockTestAttempt>;

  // Flashcards
  addFlashcard: (data: Omit<Flashcard, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateFlashcard: (card: Flashcard) => Promise<void>;
  deleteFlashcard: (cardId: string) => Promise<void>;

  // Attendance
  addAttendance: (data: Omit<AttendanceRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteAttendance: (recordId: string) => Promise<void>;

  // Marks & Grades
  addGrade: (data: Omit<GradeRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateGrade: (grade: GradeRecord) => Promise<void>;
  deleteGrade: (gradeId: string) => Promise<void>;

  // Expenses
  addExpense: (data: Omit<ExpenseRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateExpense: (expense: ExpenseRecord) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;

  // Study Sessions (Planner & Focus Timer)
  applyGeneratedSchedule: (sessions: StudySession[], replaceFromDate: string) => Promise<void>;
  addStudySession: (data: Omit<StudySession, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateStudySession: (session: StudySession) => Promise<void>;
  toggleStudySessionComplete: (session: StudySession) => Promise<void>;
  deleteStudySession: (sessionId: string) => Promise<void>;

  // Backup Restore
  restoreBackupJson: (backup: Record<string, unknown>) => Promise<{ restoredCount: number }>;
}

const StudyPilotContext = createContext<StudyPilotContextValue | null>(null);

function makeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}-${raw}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeId(raw: unknown, fallbackPrefix: string): string {
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
    if (cleaned.length >= 1) return cleaned;
  }
  return makeId(fallbackPrefix);
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in or reset your password instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google sign-in popup. Allow popups for this site and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console for this project. Enable it under Authentication -> Sign-in method, or use Continue with Google.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `The domain "${host}" is not yet authorized in Firebase Authentication. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    }
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    default:
      return error instanceof Error ? error.message : 'Authentication request failed.';
  }
}

export function StudyPilotProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isRegisteringRef = useRef(false);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [tasks, setTasks] = useState<AssignmentTask[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [mockTests, setMockTests] = useState<MockTest[]>([]);
  const [mockQuestions, setMockQuestions] = useState<MockQuestion[]>([]);
  const [mockAttempts, setMockAttempts] = useState<MockTestAttempt[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast]
  );

  useEffect(() => {
    checkAiAvailability().then((res) => setAiAvailable(res.available));
  }, []);

  // Auth State Subscription + Initial Profile Sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setSubjects([]);
        setTopics([]);
        setTasks([]);
        setEvents([]);
        setNotes([]);
        setQuizzes([]);
        setQuizAttempts([]);
        setMockTests([]);
        setMockQuestions([]);
        setMockAttempts([]);
        setFlashcards([]);
        setAttendance([]);
        setGrades([]);
        setExpenses([]);
        setStudySessions([]);
        setAuthReady(true);
        setProfileReady(true);
        setDataLoading(false);
        return;
      }

      setAuthReady(true);
      if (isRegisteringRef.current) {
        // registerWithEmail is creating the authoritative profile document; avoid race
        return;
      }

      setProfileReady(false);
      setDataLoading(true);
      const profileRef = doc(db, 'users', firebaseUser.uid);
      try {
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else if (!isRegisteringRef.current) {
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            fullName: (
              firebaseUser.displayName ||
              firebaseUser.email?.split('@')[0] ||
              'Student'
            ).slice(0, 120),
            email: (firebaseUser.email || 'student@studypilot.app').slice(0, 160),
            dailyStudyHours: 3,
            weeklyStudyGoalHours: 21,
            subjectTargetPercent: 80,
            preferredTimeSlot: 'evening',
            onboardingCompleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, newProfile);
          setProfile({
            ...newProfile,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Error loading/creating user profile:', err);
      } finally {
        setProfileReady(true);
        setDataLoading(false);
      }
    });

    return unsub;
  }, []);

  // Subscribe to per-user Firestore collections strictly when authReady && user
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const sub = <T,>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      lim = 200
    ) => {
      const path = `users/${uid}/${colName}`;
      const q = query(collection(db, path), limit(lim));
      return onSnapshot(
        q,
        (snap) => {
          setter(snap.docs.map((d) => d.data() as T));
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    };

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
          setProfileReady(true);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
    );

    const unsubs = [
      unsubProfile,
      sub<Subject>('subjects', setSubjects),
      sub<SyllabusTopic>('topics', setTopics),
      sub<AssignmentTask>('tasks', setTasks),
      sub<CalendarEvent>('events', setEvents),
      sub<NoteRecord>('notes', setNotes),
      sub<QuizRecord>('quizzes', setQuizzes),
      sub<QuizAttempt>('quizAttempts', setQuizAttempts),
      sub<MockTest>('mockTests', setMockTests),
      sub<MockQuestion>('mockQuestions', setMockQuestions, 400),
      sub<MockTestAttempt>('mockAttempts', setMockAttempts),
      sub<Flashcard>('flashcards', setFlashcards),
      sub<AttendanceRecord>('attendance', setAttendance),
      sub<GradeRecord>('grades', setGrades),
      sub<ExpenseRecord>('expenses', setExpenses),
      sub<StudySession>('studySessions', setStudySessions),
    ];

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid]);

  // Auth Methods
  const loginWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const registerWithEmail = useCallback(async (fullName: string, email: string, password: string) => {
    isRegisteringRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const trimmedName = fullName.trim().slice(0, 120) || 'Student';
      await updateProfile(cred.user, { displayName: trimmedName });
      const profileRef = doc(db, 'users', cred.user.uid);
      const initialProfile: UserProfile = {
        uid: cred.user.uid,
        fullName: trimmedName,
        email: (cred.user.email || email).trim().slice(0, 160),
        dailyStudyHours: 3,
        weeklyStudyGoalHours: 21,
        subjectTargetPercent: 80,
        preferredTimeSlot: 'evening',
        onboardingCompleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(profileRef, initialProfile);
      setProfile({
        ...initialProfile,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      setProfileReady(true);
      setAuthReady(true);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      isRegisteringRef.current = false;
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  // Profile & Onboarding
  const updateUserProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!uid) return;
      const path = `users/${uid}`;
      try {
        const allowedPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (patch.fullName !== undefined) allowedPatch.fullName = patch.fullName.trim().slice(0, 120) || 'Student';
        if (patch.email !== undefined) allowedPatch.email = patch.email.trim().slice(0, 160);
        if (patch.educationLevel !== undefined) allowedPatch.educationLevel = patch.educationLevel.trim().slice(0, 80);
        if (patch.courseOrClass !== undefined) allowedPatch.courseOrClass = patch.courseOrClass.trim().slice(0, 120);
        if (patch.institution !== undefined) allowedPatch.institution = patch.institution.trim().slice(0, 160);
        if (patch.semesterOrYear !== undefined) allowedPatch.semesterOrYear = patch.semesterOrYear.trim().slice(0, 80);
        if (patch.dailyStudyHours !== undefined) {
          allowedPatch.dailyStudyHours = Math.min(16, Math.max(0.5, Number(patch.dailyStudyHours) || 3));
        }
        if (patch.weeklyStudyGoalHours !== undefined) {
          allowedPatch.weeklyStudyGoalHours = Math.min(112, Math.max(1, Number(patch.weeklyStudyGoalHours) || 21));
        }
        if (patch.subjectTargetPercent !== undefined) {
          allowedPatch.subjectTargetPercent = Math.min(100, Math.max(1, Number(patch.subjectTargetPercent) || 80));
        }
        if (patch.preferredTimeSlot !== undefined) allowedPatch.preferredTimeSlot = patch.preferredTimeSlot;
        if (patch.studyGoals !== undefined) allowedPatch.studyGoals = patch.studyGoals.trim().slice(0, 500);
        if (patch.onboardingCompleted !== undefined) allowedPatch.onboardingCompleted = Boolean(patch.onboardingCompleted);

        await updateDoc(doc(db, path), allowedPatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const completeOnboarding = useCallback(
    async (payload: OnboardingPayload) => {
      if (!uid || !user) return;
      const path = `users/${uid}`;
      const dailyHours = Math.min(16, Math.max(0.5, Number(payload.dailyStudyHours) || 3));
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, path), {
          fullName: payload.fullName.trim().slice(0, 120) || 'Student',
          educationLevel: (payload.educationLevel || '').trim().slice(0, 80),
          courseOrClass: (payload.courseOrClass || '').trim().slice(0, 120),
          institution: (payload.institution || '').trim().slice(0, 160),
          semesterOrYear: (payload.semesterOrYear || '').trim().slice(0, 80),
          dailyStudyHours: dailyHours,
          weeklyStudyGoalHours: Math.min(112, Math.max(1, Math.round(dailyHours * 7))),
          subjectTargetPercent: 80,
          preferredTimeSlot: payload.preferredTimeSlot || 'evening',
          studyGoals: (payload.studyGoals || '').trim().slice(0, 500),
          onboardingCompleted: true,
          updatedAt: serverTimestamp(),
        });

        const colors = ['blue', 'emerald', 'indigo', 'amber', 'teal', 'rose'] as const;
        (payload.initialSubjects || []).slice(0, 8).forEach((s, idx) => {
          if (!s.name.trim()) return;
          const sid = makeId('subj');
          batch.set(doc(db, `users/${uid}/subjects/${sid}`), {
            id: sid,
            userId: uid,
            name: s.name.trim().slice(0, 120),
            code: (s.code || '').trim().toUpperCase().slice(0, 32),
            description: '',
            goal: '',
            colorToken: colors[idx % colors.length],
            iconName: 'BookOpen',
            priority: 'medium',
            examDate: (s.examDate || '').slice(0, 20),
            targetHours: 20,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, user]
  );

  // Subjects CRUD
  const addSubject = useCallback(
    async (data: Omit<Subject, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) throw new Error('Not authenticated');
      const id = makeId('subj');
      const path = `users/${uid}/subjects/${id}`;
      const record: Subject = {
        id,
        userId: uid,
        name: data.name.trim().slice(0, 120),
        code: (data.code || '').trim().toUpperCase().slice(0, 32),
        description: (data.description || '').trim().slice(0, 500),
        goal: (data.goal || '').trim().slice(0, 240),
        colorToken: data.colorToken,
        iconName: (data.iconName || 'BookOpen').slice(0, 40),
        priority: data.priority,
        examDate: (data.examDate || '').slice(0, 20),
        targetHours: Math.min(500, Math.max(1, Number(data.targetHours) || 20)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, path), record);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateSubject = useCallback(
    async (subject: Subject) => {
      if (!uid) return;
      const path = `users/${uid}/subjects/${subject.id}`;
      try {
        await updateDoc(doc(db, path), {
          name: subject.name.trim().slice(0, 120),
          code: (subject.code || '').trim().toUpperCase().slice(0, 32),
          description: (subject.description || '').trim().slice(0, 500),
          goal: (subject.goal || '').trim().slice(0, 240),
          colorToken: subject.colorToken,
          iconName: (subject.iconName || 'BookOpen').slice(0, 40),
          priority: subject.priority,
          examDate: (subject.examDate || '').slice(0, 20),
          targetHours: Math.min(500, Math.max(1, Number(subject.targetHours) || 20)),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteSubject = useCallback(
    async (subjectId: string) => {
      if (!uid) return;
      const path = `users/${uid}/subjects/${subjectId}`;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, path));
        topics
          .filter((t) => t.subjectId === subjectId)
          .forEach((t) => {
            batch.delete(doc(db, `users/${uid}/topics/${t.id}`));
          });
        studySessions
          .filter((s) => s.subjectId === subjectId)
          .forEach((s) => {
            batch.delete(doc(db, `users/${uid}/studySessions/${s.id}`));
          });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, topics, studySessions]
  );

  // Topics CRUD
  const addTopic = useCallback(
    async (data: Omit<SyllabusTopic, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) throw new Error('Not authenticated');
      const id = makeId('topic');
      const path = `users/${uid}/topics/${id}`;
      const record: SyllabusTopic = {
        id,
        userId: uid,
        subjectId: data.subjectId,
        chapterName: (data.chapterName || 'Chapter 1').trim().slice(0, 120),
        title: data.title.trim().slice(0, 180),
        subtopics: (data.subtopics || [])
          .slice(0, 20)
          .map((s) => s.trim().slice(0, 160))
          .filter(Boolean),
        estimatedMinutes: Math.min(600, Math.max(5, Number(data.estimatedMinutes) || 45)),
        priority: data.priority,
        difficulty: data.difficulty,
        targetDate: (data.targetDate || '').slice(0, 20),
        status: data.status,
        markedForRevision: Boolean(data.markedForRevision),
        revisionStage: Number(data.revisionStage) || 0,
        nextRevisionDate: (data.nextRevisionDate || '').slice(0, 20),
        lastRevisedAt: (data.lastRevisedAt || '').slice(0, 40),
        completedAt: (data.completedAt || '').slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, path), record);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateTopic = useCallback(
    async (topic: SyllabusTopic) => {
      if (!uid) return;
      const path = `users/${uid}/topics/${topic.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: topic.subjectId,
          chapterName: topic.chapterName.trim().slice(0, 120),
          title: topic.title.trim().slice(0, 180),
          subtopics: (topic.subtopics || [])
            .slice(0, 20)
            .map((s) => s.trim().slice(0, 160))
            .filter(Boolean),
          estimatedMinutes: Math.min(600, Math.max(5, Number(topic.estimatedMinutes) || 45)),
          priority: topic.priority,
          difficulty: topic.difficulty,
          targetDate: (topic.targetDate || '').slice(0, 20),
          status: topic.status,
          markedForRevision: Boolean(topic.markedForRevision),
          revisionStage: Math.min(10, Math.max(0, Number(topic.revisionStage) || 0)),
          nextRevisionDate: (topic.nextRevisionDate || '').slice(0, 20),
          lastRevisedAt: (topic.lastRevisedAt || '').slice(0, 40),
          completedAt: (topic.completedAt || '').slice(0, 40),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const toggleTopicStatus = useCallback(
    async (topic: SyllabusTopic) => {
      const nextStatus = topic.status === 'completed' ? 'pending' : 'completed';
      await updateTopic({
        ...topic,
        status: nextStatus,
        completedAt: nextStatus === 'completed' ? new Date().toISOString() : '',
      });
    },
    [updateTopic]
  );

  const deleteTopic = useCallback(
    async (topicId: string) => {
      if (!uid) return;
      const path = `users/${uid}/topics/${topicId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Tasks (Assignments) CRUD
  const addTask = useCallback(
    async (data: Omit<AssignmentTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('task');
      const path = `users/${uid}/tasks/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          subjectId: (data.subjectId || '').slice(0, 128),
          title: data.title.trim().slice(0, 180),
          description: (data.description || '').trim().slice(0, 1000),
          dueDate: data.dueDate.slice(0, 20),
          priority: data.priority,
          status: data.status,
          completedAt: data.status === 'completed' ? new Date().toISOString() : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateTask = useCallback(
    async (task: AssignmentTask) => {
      if (!uid) return;
      const path = `users/${uid}/tasks/${task.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: (task.subjectId || '').slice(0, 128),
          title: task.title.trim().slice(0, 180),
          description: (task.description || '').trim().slice(0, 1000),
          dueDate: task.dueDate.slice(0, 20),
          priority: task.priority,
          status: task.status,
          completedAt:
            task.status === 'completed' ? task.completedAt || new Date().toISOString() : '',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) return;
      const path = `users/${uid}/tasks/${taskId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Calendar Events CRUD
  const addEvent = useCallback(
    async (data: Omit<CalendarEvent, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('evt');
      const path = `users/${uid}/events/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          title: data.title.trim().slice(0, 180),
          date: data.date.slice(0, 20),
          startTime: data.startTime.slice(0, 10),
          endTime: data.endTime.slice(0, 10),
          type: data.type,
          subjectId: (data.subjectId || '').slice(0, 128),
          description: (data.description || '').trim().slice(0, 600),
          reminderMinutes: Number(data.reminderMinutes) || 30,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateEvent = useCallback(
    async (event: CalendarEvent) => {
      if (!uid) return;
      const path = `users/${uid}/events/${event.id}`;
      try {
        await updateDoc(doc(db, path), {
          title: event.title.trim().slice(0, 180),
          date: event.date.slice(0, 20),
          startTime: event.startTime.slice(0, 10),
          endTime: event.endTime.slice(0, 10),
          type: event.type,
          subjectId: (event.subjectId || '').slice(0, 128),
          description: (event.description || '').trim().slice(0, 600),
          reminderMinutes: Number(event.reminderMinutes) || 30,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteEvent = useCallback(
    async (eventId: string) => {
      if (!uid) return;
      const path = `users/${uid}/events/${eventId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Notes & PDF Library CRUD
  const createTextNote = useCallback(
    async (data: { title: string; subjectId?: string; content: string; tags?: string[] }) => {
      if (!uid) return undefined;
      const id = makeId('note');
      const path = `users/${uid}/notes/${id}`;
      const record: NoteRecord = {
        id,
        userId: uid,
        subjectId: (data.subjectId || '').slice(0, 128),
        title: data.title.trim().slice(0, 180),
        content: data.content.slice(0, 20000),
        tags: (data.tags || []).slice(0, 15).map((t) => t.trim().slice(0, 40)).filter(Boolean),
        hasPdf: false,
        fileName: '',
        fileSize: 0,
        pageCount: 0,
        mimeType: '',
        description: '',
        storagePath: '',
        storageMode: 'indexeddb',
        uploadedAt: new Date().toISOString(),
        lastOpenedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, path), record);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateNote = useCallback(
    async (note: NoteRecord) => {
      if (!uid) return;
      const path = `users/${uid}/notes/${note.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: (note.subjectId || '').slice(0, 128),
          title: note.title.trim().slice(0, 180),
          content: note.content.slice(0, 20000),
          tags: (note.tags || []).slice(0, 15).map((t) => t.trim().slice(0, 40)).filter(Boolean),
          description: (note.description || '').trim().slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const markNoteOpened = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      const path = `users/${uid}/notes/${noteId}`;
      try {
        await updateDoc(doc(db, path), {
          lastOpenedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking recency timestamp update
      }
    },
    [uid]
  );

  const uploadPdfNote = useCallback(
    async (file: File, options?: UploadPdfOptions): Promise<UploadPdfResult> => {
      if (!uid) throw new Error('Please sign in to upload PDF notes.');
      options?.onProgress?.(4);
      const parsed = await validateAndParsePdf(file);
      options?.onProgress?.(12);

      const id = makeId('note');
      const persistHandle = startPdfBinaryPersist(uid, id, file, (pct) => {
        options?.onProgress?.(Math.min(92, Math.max(12, Math.round(12 + pct * 0.8))));
      });
      options?.registerCancel?.(persistHandle.cancel);

      const persistResult = await persistHandle.promise;
      options?.onProgress?.(95);

      const nowIso = new Date().toISOString();
      const noteRecord: NoteRecord = {
        id,
        userId: uid,
        subjectId: (options?.subjectId || '').slice(0, 128),
        title: (options?.title?.trim() || file.name.replace(/\.pdf$/i, '')).slice(0, 180),
        content: parsed.extractedText.slice(0, 20000),
        tags: (options?.tags || []).slice(0, 15).map((t) => t.trim().slice(0, 40)).filter(Boolean),
        hasPdf: true,
        fileName: file.name.slice(0, 240),
        fileSize: file.size,
        pageCount: parsed.pageCount,
        mimeType: file.type || 'application/pdf',
        description: (options?.description || '').trim().slice(0, 500),
        storagePath: persistResult.storagePath,
        storageMode: persistResult.storageMode,
        uploadedAt: nowIso,
        lastOpenedAt: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const path = `users/${uid}/notes/${id}`;
      try {
        await setDoc(doc(db, path), noteRecord);
        options?.onProgress?.(100);
        return {
          note: noteRecord,
          cloudFallbackWarning: persistResult.cloudError,
        };
      } catch (err) {
        await deletePdfBinary(uid, noteRecord).catch(() => {});
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      const path = `users/${uid}/notes/${noteId}`;
      const existingNote = notes.find((n) => n.id === noteId);
      try {
        await deleteDoc(doc(db, path));
        if (existingNote) {
          await deletePdfBinary(uid, existingNote).catch(() => {});
        } else {
          await deletePdfBlob(uid, noteId).catch(() => {});
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, notes]
  );

  // Quizzes & Attempts
  const addQuizQuestion = useCallback(
    async (data: Omit<QuizRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('quiz');
      const path = `users/${uid}/quizzes/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          subjectId: (data.subjectId || '').slice(0, 128),
          topicName: data.topicName.trim().slice(0, 140),
          difficulty: data.difficulty || 'moderate',
          tags: (data.tags || []).slice(0, 10).map((t) => t.trim().slice(0, 40)).filter(Boolean),
          question: data.question.trim().slice(0, 1000),
          options: data.options.slice(0, 4).map((o) => o.trim().slice(0, 300)),
          correctIndex: Math.min(3, Math.max(0, Number(data.correctIndex) || 0)),
          explanation: (data.explanation || '').trim().slice(0, 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateQuizQuestion = useCallback(
    async (quiz: QuizRecord) => {
      if (!uid) return;
      const path = `users/${uid}/quizzes/${quiz.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: (quiz.subjectId || '').slice(0, 128),
          topicName: quiz.topicName.trim().slice(0, 140),
          difficulty: quiz.difficulty || 'moderate',
          tags: (quiz.tags || []).slice(0, 10).map((t) => t.trim().slice(0, 40)).filter(Boolean),
          question: quiz.question.trim().slice(0, 1000),
          options: quiz.options.slice(0, 4).map((o) => o.trim().slice(0, 300)),
          correctIndex: Math.min(3, Math.max(0, Number(quiz.correctIndex) || 0)),
          explanation: (quiz.explanation || '').trim().slice(0, 1000),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const addQuizQuestionsBatch = useCallback(
    async (items: Omit<QuizRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]) => {
      if (!uid || items.length === 0) return;
      const path = `users/${uid}/quizzes`;
      try {
        const batch = writeBatch(db);
        for (const data of items) {
          const id = makeId('quiz');
          batch.set(doc(db, `${path}/${id}`), {
            id,
            userId: uid,
            subjectId: (data.subjectId || '').slice(0, 128),
            topicName: data.topicName.trim().slice(0, 140),
            difficulty: data.difficulty || 'moderate',
            tags: (data.tags || []).slice(0, 10).map((t) => t.trim().slice(0, 40)).filter(Boolean),
            question: data.question.trim().slice(0, 1000),
            options: data.options.slice(0, 4).map((o) => o.trim().slice(0, 300)),
            correctIndex: Math.min(3, Math.max(0, Number(data.correctIndex) || 0)),
            explanation: (data.explanation || '').trim().slice(0, 1000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid]
  );

  const deleteQuizQuestion = useCallback(
    async (quizId: string) => {
      if (!uid) return;
      const path = `users/${uid}/quizzes/${quizId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const recordQuizAttempt = useCallback(
    async (attempt: Omit<QuizAttempt, 'id' | 'userId' | 'createdAt'>) => {
      if (!uid) throw new Error('Not authenticated');
      const id = makeId('att');
      const path = `users/${uid}/quizAttempts/${id}`;
      const record: QuizAttempt = {
        id,
        userId: uid,
        subjectId: (attempt.subjectId || '').slice(0, 128),
        topicName: attempt.topicName.trim().slice(0, 140),
        totalQuestions: attempt.totalQuestions,
        correctCount: attempt.correctCount,
        scorePercent: attempt.scorePercent,
        durationSeconds: attempt.durationSeconds,
        createdAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, path), record);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  // Mock Tests, Questions & Attempts
  const addMockTest = useCallback(
    async (data: Omit<MockTest, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) throw new Error('Not authenticated');
      const id = makeId('mtest');
      const path = `users/${uid}/mockTests/${id}`;
      const record: MockTest = {
        id,
        userId: uid,
        subjectId: (data.subjectId || '').slice(0, 128),
        subjectName: (data.subjectName || '').trim().slice(0, 120),
        title: data.title.trim().slice(0, 160),
        instructions: (data.instructions || '').trim().slice(0, 2000),
        durationMinutes: Math.min(360, Math.max(1, Number(data.durationMinutes) || 30)),
        totalQuestions: Math.min(200, Math.max(1, Number(data.totalQuestions) || 10)),
        marksPerCorrect: Math.min(100, Math.max(0.25, Number(data.marksPerCorrect) || 1)),
        negativeMarks: Math.min(100, Math.max(0, Number(data.negativeMarks) || 0)),
        totalMarks: Math.min(10000, Math.max(0.25, Number(data.totalMarks) || 10)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, path), record);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateMockTest = useCallback(
    async (test: MockTest) => {
      if (!uid) return;
      const path = `users/${uid}/mockTests/${test.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: (test.subjectId || '').slice(0, 128),
          subjectName: (test.subjectName || '').trim().slice(0, 120),
          title: test.title.trim().slice(0, 160),
          instructions: (test.instructions || '').trim().slice(0, 2000),
          durationMinutes: Math.min(360, Math.max(1, Number(test.durationMinutes) || 30)),
          totalQuestions: Math.min(200, Math.max(1, Number(test.totalQuestions) || 10)),
          marksPerCorrect: Math.min(100, Math.max(0.25, Number(test.marksPerCorrect) || 1)),
          negativeMarks: Math.min(100, Math.max(0, Number(test.negativeMarks) || 0)),
          totalMarks: Math.min(10000, Math.max(0.25, Number(test.totalMarks) || 10)),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteMockTest = useCallback(
    async (testId: string) => {
      if (!uid) return;
      const path = `users/${uid}/mockTests/${testId}`;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, path));
        mockQuestions
          .filter((q) => q.testId === testId)
          .forEach((q) => {
            batch.delete(doc(db, `users/${uid}/mockQuestions/${q.id}`));
          });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, mockQuestions]
  );

  const addMockQuestion = useCallback(
    async (data: Omit<MockQuestion, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) throw new Error('Not authenticated');
      const id = makeId('mq');
      const path = `users/${uid}/mockQuestions/${id}`;
      const cleanOptions = data.options.slice(0, 6).map((o) => o.trim().slice(0, 300)).filter(Boolean);
      const record: MockQuestion = {
        id,
        userId: uid,
        testId: data.testId,
        subjectId: (data.subjectId || '').slice(0, 128),
        topicName: (data.topicName || 'General').trim().slice(0, 140),
        difficulty: data.difficulty || 'moderate',
        tags: (data.tags || []).slice(0, 10).map((t) => t.trim().slice(0, 40)).filter(Boolean),
        question: data.question.trim().slice(0, 1200),
        options: cleanOptions,
        correctIndex: Math.min(Math.max(0, cleanOptions.length - 1), Math.max(0, Number(data.correctIndex) || 0)),
        explanation: (data.explanation || '').trim().slice(0, 1200),
        orderIndex: Math.min(500, Math.max(0, Number(data.orderIndex) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, path), record);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const addMockQuestionsBatch = useCallback(
    async (items: Omit<MockQuestion, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]) => {
      if (!uid || items.length === 0) return;
      const path = `users/${uid}/mockQuestions`;
      try {
        const batch = writeBatch(db);
        for (const data of items) {
          const id = makeId('mq');
          const cleanOptions = data.options.slice(0, 6).map((o) => o.trim().slice(0, 300)).filter(Boolean);
          batch.set(doc(db, `${path}/${id}`), {
            id,
            userId: uid,
            testId: data.testId,
            subjectId: (data.subjectId || '').slice(0, 128),
            topicName: (data.topicName || 'General').trim().slice(0, 140),
            difficulty: data.difficulty || 'moderate',
            tags: (data.tags || []).slice(0, 10).map((t) => t.trim().slice(0, 40)).filter(Boolean),
            question: data.question.trim().slice(0, 1200),
            options: cleanOptions,
            correctIndex: Math.min(Math.max(0, cleanOptions.length - 1), Math.max(0, Number(data.correctIndex) || 0)),
            explanation: (data.explanation || '').trim().slice(0, 1200),
            orderIndex: Math.min(500, Math.max(0, Number(data.orderIndex) || 0)),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid]
  );

  const updateMockQuestion = useCallback(
    async (question: MockQuestion) => {
      if (!uid) return;
      const path = `users/${uid}/mockQuestions/${question.id}`;
      const cleanOptions = question.options.slice(0, 6).map((o) => o.trim().slice(0, 300)).filter(Boolean);
      try {
        await updateDoc(doc(db, path), {
          subjectId: (question.subjectId || '').slice(0, 128),
          topicName: (question.topicName || 'General').trim().slice(0, 140),
          difficulty: question.difficulty || 'moderate',
          tags: (question.tags || []).slice(0, 10).map((t) => t.trim().slice(0, 40)).filter(Boolean),
          question: question.question.trim().slice(0, 1200),
          options: cleanOptions,
          correctIndex: Math.min(Math.max(0, cleanOptions.length - 1), Math.max(0, Number(question.correctIndex) || 0)),
          explanation: (question.explanation || '').trim().slice(0, 1200),
          orderIndex: Math.min(500, Math.max(0, Number(question.orderIndex) || 0)),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteMockQuestion = useCallback(
    async (questionId: string) => {
      if (!uid) return;
      const path = `users/${uid}/mockQuestions/${questionId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const recordMockAttempt = useCallback(
    async (attempt: Omit<MockTestAttempt, 'id' | 'userId' | 'createdAt'>) => {
      if (!uid) throw new Error('Not authenticated');
      const id = makeId('matt');
      const path = `users/${uid}/mockAttempts/${id}`;
      const record: MockTestAttempt = {
        id,
        userId: uid,
        testId: attempt.testId,
        testTitle: attempt.testTitle.trim().slice(0, 160),
        subjectId: (attempt.subjectId || '').slice(0, 128),
        subjectName: (attempt.subjectName || '').trim().slice(0, 120),
        totalQuestions: attempt.totalQuestions,
        attemptedCount: attempt.attemptedCount,
        correctCount: attempt.correctCount,
        incorrectCount: attempt.incorrectCount,
        unattemptedCount: attempt.unattemptedCount,
        score: Number(attempt.score.toFixed(2)),
        totalMarks: attempt.totalMarks,
        percentage: Math.min(100, Math.max(-100, Number(attempt.percentage.toFixed(1)))),
        accuracy: Math.min(100, Math.max(0, Number(attempt.accuracy.toFixed(1)))),
        durationSeconds: Math.max(0, Math.round(attempt.durationSeconds)),
        answers: attempt.answers.slice(0, 200),
        createdAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, path), record);
        return record;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  // Flashcards
  const addFlashcard = useCallback(
    async (data: Omit<Flashcard, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('card');
      const path = `users/${uid}/flashcards/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          subjectId: (data.subjectId || '').slice(0, 128),
          front: data.front.trim().slice(0, 600),
          back: data.back.trim().slice(0, 1200),
          nextReviewDate: data.nextReviewDate.slice(0, 20),
          confidence: data.confidence,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateFlashcard = useCallback(
    async (card: Flashcard) => {
      if (!uid) return;
      const path = `users/${uid}/flashcards/${card.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: (card.subjectId || '').slice(0, 128),
          front: card.front.trim().slice(0, 600),
          back: card.back.trim().slice(0, 1200),
          nextReviewDate: card.nextReviewDate.slice(0, 20),
          confidence: card.confidence,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteFlashcard = useCallback(
    async (cardId: string) => {
      if (!uid) return;
      const path = `users/${uid}/flashcards/${cardId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Attendance
  const addAttendance = useCallback(
    async (data: Omit<AttendanceRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('attlog');
      const path = `users/${uid}/attendance/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          subjectId: (data.subjectId || '').slice(0, 128),
          subjectName: data.subjectName.trim().slice(0, 120),
          date: data.date.slice(0, 20),
          status: data.status,
          targetPercent: Math.min(100, Math.max(1, Number(data.targetPercent) || 75)),
          notes: (data.notes || '').trim().slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteAttendance = useCallback(
    async (recordId: string) => {
      if (!uid) return;
      const path = `users/${uid}/attendance/${recordId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Grades
  const addGrade = useCallback(
    async (data: Omit<GradeRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('grd');
      const path = `users/${uid}/grades/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          subjectId: (data.subjectId || '').slice(0, 128),
          subjectName: data.subjectName.trim().slice(0, 120),
          examTitle: data.examTitle.trim().slice(0, 140),
          examDate: data.examDate.slice(0, 20),
          marksObtained: Math.max(0, Number(data.marksObtained) || 0),
          maxMarks: Math.max(1, Number(data.maxMarks) || 100),
          gradeLabel: (data.gradeLabel || '').trim().slice(0, 16),
          notes: (data.notes || '').trim().slice(0, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateGrade = useCallback(
    async (grade: GradeRecord) => {
      if (!uid) return;
      const path = `users/${uid}/grades/${grade.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: (grade.subjectId || '').slice(0, 128),
          subjectName: grade.subjectName.trim().slice(0, 120),
          examTitle: grade.examTitle.trim().slice(0, 140),
          examDate: grade.examDate.slice(0, 20),
          marksObtained: Math.max(0, Number(grade.marksObtained) || 0),
          maxMarks: Math.max(1, Number(grade.maxMarks) || 100),
          gradeLabel: (grade.gradeLabel || '').trim().slice(0, 16),
          notes: (grade.notes || '').trim().slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteGrade = useCallback(
    async (gradeId: string) => {
      if (!uid) return;
      const path = `users/${uid}/grades/${gradeId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Expenses
  const addExpense = useCallback(
    async (data: Omit<ExpenseRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('exp');
      const path = `users/${uid}/expenses/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          title: data.title.trim().slice(0, 160),
          category: data.category,
          amount: Math.max(0, Number(data.amount) || 0),
          status: data.status,
          dueDate: (data.dueDate || '').slice(0, 20),
          paymentDate: (data.paymentDate || '').slice(0, 20),
          notes: (data.notes || '').trim().slice(0, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateExpense = useCallback(
    async (expense: ExpenseRecord) => {
      if (!uid) return;
      const path = `users/${uid}/expenses/${expense.id}`;
      try {
        await updateDoc(doc(db, path), {
          title: expense.title.trim().slice(0, 160),
          category: expense.category,
          amount: Math.max(0, Number(expense.amount) || 0),
          status: expense.status,
          dueDate: (expense.dueDate || '').slice(0, 20),
          paymentDate: (expense.paymentDate || '').slice(0, 20),
          notes: (expense.notes || '').trim().slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      if (!uid) return;
      const path = `users/${uid}/expenses/${expenseId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Study Sessions
  const applyGeneratedSchedule = useCallback(
    async (generated: StudySession[], replaceFromDate: string) => {
      if (!uid) return;
      const path = `users/${uid}/studySessions`;
      try {
        const batch = writeBatch(db);
        studySessions
          .filter((s) => !(s.status === 'completed' || s.isManual || s.date < replaceFromDate))
          .forEach((s) => {
            batch.delete(doc(db, `${path}/${s.id}`));
          });

        for (const s of generated) {
          batch.set(doc(db, `${path}/${s.id}`), {
            id: s.id,
            userId: uid,
            subjectId: (s.subjectId || '').slice(0, 128),
            topicId: (s.topicId || '').slice(0, 128),
            title: s.title.trim().slice(0, 180),
            date: s.date.slice(0, 20),
            startTime: s.startTime.slice(0, 10),
            durationMinutes: Math.min(720, Math.max(1, Number(s.durationMinutes) || 30)),
            sessionType: s.sessionType,
            status: s.status,
            isManual: Boolean(s.isManual),
            notes: (s.notes || '').slice(0, 400),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, studySessions]
  );

  const addStudySession = useCallback(
    async (data: Omit<StudySession, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = makeId('sess');
      const path = `users/${uid}/studySessions/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          subjectId: (data.subjectId || '').slice(0, 128),
          topicId: (data.topicId || '').slice(0, 128),
          title: data.title.trim().slice(0, 180),
          date: data.date.slice(0, 20),
          startTime: data.startTime.slice(0, 10),
          durationMinutes: Math.min(720, Math.max(1, Number(data.durationMinutes) || 25)),
          sessionType: data.sessionType,
          status: data.status,
          isManual: Boolean(data.isManual),
          notes: (data.notes || '').trim().slice(0, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateStudySession = useCallback(
    async (session: StudySession) => {
      if (!uid) return;
      const path = `users/${uid}/studySessions/${session.id}`;
      try {
        await updateDoc(doc(db, path), {
          subjectId: (session.subjectId || '').slice(0, 128),
          topicId: (session.topicId || '').slice(0, 128),
          title: session.title.trim().slice(0, 180),
          date: session.date.slice(0, 20),
          startTime: session.startTime.slice(0, 10),
          durationMinutes: Math.min(720, Math.max(1, Number(session.durationMinutes) || 25)),
          sessionType: session.sessionType,
          status: session.status,
          isManual: Boolean(session.isManual),
          notes: (session.notes || '').trim().slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const toggleStudySessionComplete = useCallback(
    async (session: StudySession) => {
      const nextStatus = session.status === 'completed' ? 'scheduled' : 'completed';
      await updateStudySession({ ...session, status: nextStatus });
      if (nextStatus === 'completed' && session.topicId) {
        const linked = topics.find((t) => t.id === session.topicId);
        if (linked && linked.status !== 'completed') {
          await updateTopic({
            ...linked,
            status: 'completed',
            completedAt: new Date().toISOString(),
          });
        }
      }
    },
    [updateStudySession, topics, updateTopic]
  );

  const deleteStudySession = useCallback(
    async (sessionId: string) => {
      if (!uid) return;
      const path = `users/${uid}/studySessions/${sessionId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Restore Backup JSON strictly under authenticated uid
  const restoreBackupJson = useCallback(
    async (backup: Record<string, unknown>): Promise<{ restoredCount: number }> => {
      if (!uid) throw new Error('Not authenticated');
      const commitWrites = async (
        ops: Array<{ path: string; data: Record<string, unknown> }>
      ) => {
        for (let i = 0; i < ops.length; i += 350) {
          const chunk = ops.slice(i, i + 350);
          const batch = writeBatch(db);
          for (const item of chunk) {
            batch.set(doc(db, item.path), item.data);
          }
          await batch.commit();
        }
      };

      const parentOps: Array<{ path: string; data: Record<string, unknown> }> = [];
      const childOps: Array<{ path: string; data: Record<string, unknown> }> = [];
      const subjectIdMap = new Map<string, string>();
      const mockTestIdMap = new Map<string, string>();

      const rawSubjects = Array.isArray(backup.subjects) ? backup.subjects.slice(0, 100) : [];
      for (const raw of rawSubjects) {
        if (!raw || typeof raw !== 'object') continue;
        const s = raw as Record<string, unknown>;
        if (typeof s.name !== 'string' || !s.name.trim()) continue;
        const oldId = typeof s.id === 'string' ? s.id : '';
        const id = sanitizeId(oldId, 'subj');
        if (oldId) subjectIdMap.set(oldId, id);
        parentOps.push({
          path: `users/${uid}/subjects/${id}`,
          data: {
            id,
            userId: uid,
            name: s.name.trim().slice(0, 120),
            code: typeof s.code === 'string' ? s.code.trim().toUpperCase().slice(0, 32) : '',
            description: typeof s.description === 'string' ? s.description.trim().slice(0, 500) : '',
            goal: typeof s.goal === 'string' ? s.goal.trim().slice(0, 240) : '',
            colorToken: ['blue', 'slate', 'emerald', 'amber', 'rose', 'indigo', 'teal'].includes(String(s.colorToken))
              ? String(s.colorToken)
              : 'blue',
            iconName: typeof s.iconName === 'string' ? s.iconName.slice(0, 40) : 'BookOpen',
            priority: ['low', 'medium', 'high'].includes(String(s.priority)) ? String(s.priority) : 'medium',
            examDate: typeof s.examDate === 'string' ? s.examDate.slice(0, 20) : '',
            targetHours: Math.min(500, Math.max(1, Number(s.targetHours) || 20)),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      const rawMockTests = Array.isArray(backup.mockTests) ? backup.mockTests.slice(0, 100) : [];
      for (const raw of rawMockTests) {
        if (!raw || typeof raw !== 'object') continue;
        const m = raw as Record<string, unknown>;
        if (typeof m.title !== 'string' || !m.title.trim()) continue;
        const oldId = typeof m.id === 'string' ? m.id : '';
        const id = sanitizeId(oldId, 'mtest');
        if (oldId) mockTestIdMap.set(oldId, id);
        parentOps.push({
          path: `users/${uid}/mockTests/${id}`,
          data: {
            id,
            userId: uid,
            subjectId: typeof m.subjectId === 'string' ? (subjectIdMap.get(m.subjectId) || m.subjectId.slice(0, 128)) : '',
            subjectName: typeof m.subjectName === 'string' ? m.subjectName.trim().slice(0, 120) : '',
            title: m.title.trim().slice(0, 160),
            instructions: typeof m.instructions === 'string' ? m.instructions.trim().slice(0, 2000) : '',
            durationMinutes: Math.min(360, Math.max(1, Number(m.durationMinutes) || 30)),
            totalQuestions: Math.min(200, Math.max(1, Number(m.totalQuestions) || 10)),
            marksPerCorrect: Math.min(100, Math.max(0.25, Number(m.marksPerCorrect) || 1)),
            negativeMarks: Math.min(100, Math.max(0, Number(m.negativeMarks) || 0)),
            totalMarks: Math.min(10000, Math.max(0.25, Number(m.totalMarks) || 10)),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      // Commit parents first so Firestore exists() rules succeed
      await commitWrites(parentOps);

      const rawTopics = Array.isArray(backup.topics) ? backup.topics.slice(0, 300) : [];
      for (const raw of rawTopics) {
        if (!raw || typeof raw !== 'object') continue;
        const t = raw as Record<string, unknown>;
        const mappedSubjectId = typeof t.subjectId === 'string' ? (subjectIdMap.get(t.subjectId) || t.subjectId) : '';
        if (!mappedSubjectId || typeof t.title !== 'string' || !t.title.trim()) continue;
        const id = sanitizeId(t.id, 'topic');
        childOps.push({
          path: `users/${uid}/topics/${id}`,
          data: {
            id,
            userId: uid,
            subjectId: mappedSubjectId,
            chapterName: typeof t.chapterName === 'string' && t.chapterName.trim() ? t.chapterName.trim().slice(0, 120) : 'Chapter 1',
            title: t.title.trim().slice(0, 180),
            subtopics: Array.isArray(t.subtopics) ? t.subtopics.filter((x): x is string => typeof x === 'string').slice(0, 20) : [],
            estimatedMinutes: Math.min(600, Math.max(5, Number(t.estimatedMinutes) || 45)),
            priority: ['low', 'medium', 'high'].includes(String(t.priority)) ? String(t.priority) : 'medium',
            difficulty: ['easy', 'moderate', 'hard'].includes(String(t.difficulty)) ? String(t.difficulty) : 'moderate',
            targetDate: typeof t.targetDate === 'string' ? t.targetDate.slice(0, 20) : '',
            status: t.status === 'completed' ? 'completed' : 'pending',
            markedForRevision: Boolean(t.markedForRevision),
            revisionStage: Math.min(10, Math.max(0, Number(t.revisionStage) || 0)),
            nextRevisionDate: typeof t.nextRevisionDate === 'string' ? t.nextRevisionDate.slice(0, 20) : '',
            lastRevisedAt: typeof t.lastRevisedAt === 'string' ? t.lastRevisedAt.slice(0, 40) : '',
            completedAt: typeof t.completedAt === 'string' ? t.completedAt.slice(0, 40) : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      const rawTasks = Array.isArray(backup.tasks) ? backup.tasks.slice(0, 300) : [];
      for (const raw of rawTasks) {
        if (!raw || typeof raw !== 'object') continue;
        const t = raw as Record<string, unknown>;
        if (typeof t.title !== 'string' || !t.title.trim()) continue;
        const id = sanitizeId(t.id, 'task');
        childOps.push({
          path: `users/${uid}/tasks/${id}`,
          data: {
            id,
            userId: uid,
            subjectId: typeof t.subjectId === 'string' ? (subjectIdMap.get(t.subjectId) || t.subjectId.slice(0, 128)) : '',
            title: t.title.trim().slice(0, 180),
            description: typeof t.description === 'string' ? t.description.trim().slice(0, 1000) : '',
            dueDate: typeof t.dueDate === 'string' && t.dueDate.length >= 4 ? t.dueDate.slice(0, 20) : new Date().toISOString().slice(0, 10),
            priority: ['low', 'medium', 'high'].includes(String(t.priority)) ? String(t.priority) : 'medium',
            status: ['pending', 'in_progress', 'completed'].includes(String(t.status)) ? String(t.status) : 'pending',
            completedAt: typeof t.completedAt === 'string' ? t.completedAt.slice(0, 40) : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      const rawQuizzes = Array.isArray(backup.quizzes) ? backup.quizzes.slice(0, 300) : [];
      for (const raw of rawQuizzes) {
        if (!raw || typeof raw !== 'object') continue;
        const q = raw as Record<string, unknown>;
        if (typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length < 4) continue;
        const opts = q.options.slice(0, 4).map((o) => String(o || '').trim().slice(0, 300));
        if (opts.some((o) => !o)) continue;
        const id = sanitizeId(q.id, 'quiz');
        childOps.push({
          path: `users/${uid}/quizzes/${id}`,
          data: {
            id,
            userId: uid,
            subjectId: typeof q.subjectId === 'string' ? (subjectIdMap.get(q.subjectId) || q.subjectId.slice(0, 128)) : '',
            topicName: typeof q.topicName === 'string' && q.topicName.trim() ? q.topicName.trim().slice(0, 140) : 'General',
            difficulty: ['easy', 'moderate', 'hard'].includes(String(q.difficulty)) ? String(q.difficulty) : 'moderate',
            tags: Array.isArray(q.tags) ? q.tags.filter((x): x is string => typeof x === 'string').slice(0, 10) : [],
            question: q.question.trim().slice(0, 1000),
            options: opts,
            correctIndex: Math.min(3, Math.max(0, Number(q.correctIndex) || 0)),
            explanation: typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 1000) : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      const rawFlashcards = Array.isArray(backup.flashcards) ? backup.flashcards.slice(0, 300) : [];
      for (const raw of rawFlashcards) {
        if (!raw || typeof raw !== 'object') continue;
        const f = raw as Record<string, unknown>;
        if (typeof f.front !== 'string' || typeof f.back !== 'string' || !f.front.trim() || !f.back.trim()) continue;
        const id = sanitizeId(f.id, 'card');
        childOps.push({
          path: `users/${uid}/flashcards/${id}`,
          data: {
            id,
            userId: uid,
            subjectId: typeof f.subjectId === 'string' ? (subjectIdMap.get(f.subjectId) || f.subjectId.slice(0, 128)) : '',
            front: f.front.trim().slice(0, 600),
            back: f.back.trim().slice(0, 1200),
            nextReviewDate: typeof f.nextReviewDate === 'string' && f.nextReviewDate.length >= 4 ? f.nextReviewDate.slice(0, 20) : new Date().toISOString().slice(0, 10),
            confidence: ['hard', 'good', 'easy'].includes(String(f.confidence)) ? String(f.confidence) : 'good',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      const rawMockQuestions = Array.isArray(backup.mockQuestions) ? backup.mockQuestions.slice(0, 400) : [];
      for (const raw of rawMockQuestions) {
        if (!raw || typeof raw !== 'object') continue;
        const mq = raw as Record<string, unknown>;
        const mappedTestId = typeof mq.testId === 'string' ? (mockTestIdMap.get(mq.testId) || mq.testId) : '';
        if (!mappedTestId || typeof mq.question !== 'string' || !Array.isArray(mq.options) || mq.options.length < 2) continue;
        const opts = mq.options.slice(0, 6).map((o) => String(o || '').trim().slice(0, 300)).filter(Boolean);
        if (opts.length < 2) continue;
        const id = sanitizeId(mq.id, 'mq');
        childOps.push({
          path: `users/${uid}/mockQuestions/${id}`,
          data: {
            id,
            userId: uid,
            testId: mappedTestId,
            subjectId: typeof mq.subjectId === 'string' ? (subjectIdMap.get(mq.subjectId) || mq.subjectId.slice(0, 128)) : '',
            topicName: typeof mq.topicName === 'string' && mq.topicName.trim() ? mq.topicName.trim().slice(0, 140) : 'General',
            difficulty: ['easy', 'moderate', 'hard'].includes(String(mq.difficulty)) ? String(mq.difficulty) : 'moderate',
            tags: Array.isArray(mq.tags) ? mq.tags.filter((x): x is string => typeof x === 'string').slice(0, 10) : [],
            question: mq.question.trim().slice(0, 1200),
            options: opts,
            correctIndex: Math.min(opts.length - 1, Math.max(0, Number(mq.correctIndex) || 0)),
            explanation: typeof mq.explanation === 'string' ? mq.explanation.trim().slice(0, 1200) : '',
            orderIndex: Math.min(500, Math.max(0, Number(mq.orderIndex) || 0)),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      const rawGrades = Array.isArray(backup.grades) ? backup.grades.slice(0, 200) : [];
      for (const raw of rawGrades) {
        if (!raw || typeof raw !== 'object') continue;
        const g = raw as Record<string, unknown>;
        if (typeof g.subjectName !== 'string' || typeof g.examTitle !== 'string') continue;
        const id = sanitizeId(g.id, 'grd');
        childOps.push({
          path: `users/${uid}/grades/${id}`,
          data: {
            id,
            userId: uid,
            subjectId: typeof g.subjectId === 'string' ? (subjectIdMap.get(g.subjectId) || g.subjectId.slice(0, 128)) : '',
            subjectName: g.subjectName.trim().slice(0, 120) || 'Subject',
            examTitle: g.examTitle.trim().slice(0, 140) || 'Exam',
            examDate: typeof g.examDate === 'string' && g.examDate.length >= 4 ? g.examDate.slice(0, 20) : new Date().toISOString().slice(0, 10),
            marksObtained: Math.max(0, Number(g.marksObtained) || 0),
            maxMarks: Math.max(1, Number(g.maxMarks) || 100),
            gradeLabel: typeof g.gradeLabel === 'string' ? g.gradeLabel.slice(0, 16) : '',
            notes: typeof g.notes === 'string' ? g.notes.slice(0, 400) : '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      await commitWrites(childOps);
      return { restoredCount: parentOps.length + childOps.length };
    },
    [uid]
  );

  return (
    <StudyPilotContext.Provider
      value={{
        user,
        profile,
        authReady,
        profileReady,
        dataLoading,
        aiAvailable,
        sidebarCollapsed,
        setSidebarCollapsed,
        toasts,
        addToast,
        dismissToast,
        loginWithGoogle,
        registerWithEmail,
        loginWithEmail,
        sendPasswordReset,
        logout,
        completeOnboarding,
        updateUserProfile,
        subjects,
        topics,
        tasks,
        events,
        notes,
        quizzes,
        quizAttempts,
        mockTests,
        mockQuestions,
        mockAttempts,
        flashcards,
        attendance,
        grades,
        expenses,
        studySessions,
        addSubject,
        updateSubject,
        deleteSubject,
        addTopic,
        updateTopic,
        toggleTopicStatus,
        deleteTopic,
        addTask,
        updateTask,
        deleteTask,
        addEvent,
        updateEvent,
        deleteEvent,
        createTextNote,
        updateNote,
        markNoteOpened,
        uploadPdfNote,
        deleteNote,
        addQuizQuestion,
        updateQuizQuestion,
        addQuizQuestionsBatch,
        deleteQuizQuestion,
        recordQuizAttempt,
        addMockTest,
        updateMockTest,
        deleteMockTest,
        addMockQuestion,
        addMockQuestionsBatch,
        updateMockQuestion,
        deleteMockQuestion,
        recordMockAttempt,
        addFlashcard,
        updateFlashcard,
        deleteFlashcard,
        addAttendance,
        deleteAttendance,
        addGrade,
        updateGrade,
        deleteGrade,
        addExpense,
        updateExpense,
        deleteExpense,
        applyGeneratedSchedule,
        addStudySession,
        updateStudySession,
        toggleStudySessionComplete,
        deleteStudySession,
        restoreBackupJson,
      }}
    >
      {children}
    </StudyPilotContext.Provider>
  );
}

export function useStudyPilot() {
  const ctx = useContext(StudyPilotContext);
  if (!ctx) throw new Error('useStudyPilot must be used within StudyPilotProvider');
  return ctx;
}
