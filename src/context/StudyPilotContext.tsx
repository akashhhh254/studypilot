import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
import { deletePdfBlob, savePdfBlob } from '../db/pdfBlobStore';
import { checkAiAvailability } from '../services/aiService';
import { validateAndParsePdf } from '../services/pdfService';
import type {
  AssignmentTask,
  AttendanceRecord,
  CalendarEvent,
  ExpenseRecord,
  Flashcard,
  GradeRecord,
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

interface StudyPilotContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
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
  createTextNote: (data: { title: string; subjectId?: string; content: string; tags?: string[] }) => Promise<void>;
  updateNote: (note: NoteRecord) => Promise<void>;
  uploadPdfNote: (file: File, subjectId?: string, title?: string, tags?: string[]) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;

  // Quizzes & Attempts
  addQuizQuestion: (data: Omit<QuizRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  addQuizQuestionsBatch: (items: Omit<QuizRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]) => Promise<void>;
  deleteQuizQuestion: (quizId: string) => Promise<void>;
  recordQuizAttempt: (attempt: Omit<QuizAttempt, 'id' | 'userId' | 'createdAt'>) => Promise<QuizAttempt>;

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
}

const StudyPilotContext = createContext<StudyPilotContextValue | null>(null);

function makeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}-${raw}`.replace(/[^a-zA-Z0-9_-]/g, '');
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
  const [dataLoading, setDataLoading] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [tasks, setTasks] = useState<AssignmentTask[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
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
        setFlashcards([]);
        setAttendance([]);
        setGrades([]);
        setExpenses([]);
        setStudySessions([]);
        setAuthReady(true);
        return;
      }

      setDataLoading(true);
      const profileRef = doc(db, 'users', firebaseUser.uid);
      try {
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            fullName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Student').slice(0, 120),
            email: (firebaseUser.email || 'student@studypilot.app').slice(0, 160),
            dailyStudyHours: 3,
            preferredTimeSlot: 'evening',
            onboardingCompleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, newProfile);
          setProfile({ ...newProfile, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        }
      } catch (err) {
        console.error('Error loading/creating user profile:', err);
      } finally {
        setAuthReady(true);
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
        if (snap.exists()) setProfile(snap.data() as UserProfile);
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
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const trimmedName = fullName.trim().slice(0, 120);
      await updateProfile(cred.user, { displayName: trimmedName });
      const profileRef = doc(db, 'users', cred.user.uid);
      const initialProfile: UserProfile = {
        uid: cred.user.uid,
        fullName: trimmedName,
        email: (cred.user.email || email).trim().slice(0, 160),
        dailyStudyHours: 3,
        preferredTimeSlot: 'evening',
        onboardingCompleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(profileRef, initialProfile);
      setProfile(initialProfile);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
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
        const allowedKeys = [
          'fullName', 'email', 'educationLevel', 'courseOrClass', 'institution',
          'semesterOrYear', 'dailyStudyHours', 'preferredTimeSlot', 'studyGoals', 'onboardingCompleted',
        ] as const;
        for (const k of allowedKeys) {
          if (patch[k] !== undefined) allowedPatch[k] = patch[k];
        }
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
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, path), {
          fullName: payload.fullName.trim().slice(0, 120) || 'Student',
          educationLevel: (payload.educationLevel || '').trim().slice(0, 80),
          courseOrClass: (payload.courseOrClass || '').trim().slice(0, 120),
          institution: (payload.institution || '').trim().slice(0, 160),
          semesterOrYear: (payload.semesterOrYear || '').trim().slice(0, 80),
          dailyStudyHours: Math.min(16, Math.max(0.5, Number(payload.dailyStudyHours) || 3)),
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
        topics.filter((t) => t.subjectId === subjectId).forEach((t) => {
          batch.delete(doc(db, `users/${uid}/topics/${t.id}`));
        });
        studySessions.filter((s) => s.subjectId === subjectId).forEach((s) => {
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
        subtopics: (data.subtopics || []).slice(0, 20).map((s) => s.trim().slice(0, 160)).filter(Boolean),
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
          subtopics: (topic.subtopics || []).slice(0, 20).map((s) => s.trim().slice(0, 160)).filter(Boolean),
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
          completedAt: task.status === 'completed' ? task.completedAt || new Date().toISOString() : '',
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
      if (!uid) return;
      const id = makeId('note');
      const path = `users/${uid}/notes/${id}`;
      try {
        await setDoc(doc(db, path), {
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
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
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
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const uploadPdfNote = useCallback(
    async (file: File, subjectId?: string, title?: string, tags?: string[]) => {
      if (!uid) throw new Error('Not authenticated');
      const parsed = await validateAndParsePdf(file);
      const id = makeId('note');
      await savePdfBlob(uid, id, file);
      const path = `users/${uid}/notes/${id}`;
      try {
        await setDoc(doc(db, path), {
          id,
          userId: uid,
          subjectId: (subjectId || '').slice(0, 128),
          title: (title?.trim() || file.name.replace(/\.pdf$/i, '')).slice(0, 180),
          content: parsed.extractedText.slice(0, 20000),
          tags: (tags || []).slice(0, 15).map((t) => t.trim().slice(0, 40)).filter(Boolean),
          hasPdf: true,
          fileName: file.name.slice(0, 240),
          fileSize: file.size,
          pageCount: parsed.pageCount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        await deletePdfBlob(uid, id).catch(() => {});
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      const path = `users/${uid}/notes/${noteId}`;
      try {
        await deleteDoc(doc(db, path));
        await deletePdfBlob(uid, noteId).catch(() => {});
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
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

  return (
    <StudyPilotContext.Provider
      value={{
        user,
        profile,
        authReady,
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
        uploadPdfNote,
        deleteNote,
        addQuizQuestion,
        addQuizQuestionsBatch,
        deleteQuizQuestion,
        recordQuizAttempt,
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
