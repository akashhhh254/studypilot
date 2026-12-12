# StudyPilot Firestore Security Specification

## 1. Data Invariants
1. **Strict User Isolation (PII & Workspace)**: Every user document `/users/{userId}` and every nested subcollection (`/subjects/`, `/topics/`, `/tasks/`, `/events/`, `/notes/`, `/quizzes/`, `/quizAttempts/`, `/flashcards/`, `/attendance/`, `/grades/`, `/expenses/`, `/studySessions/`, `/mockTests/`, `/mockQuestions/`, `/mockAttempts/`) is strictly private to the authenticated owner (`request.auth.uid == userId`).
2. **Identity Integrity**: On creation, `incoming().userId == request.auth.uid` (and `incoming().uid == request.auth.uid` on profile). On update, `userId` / `uid` and `createdAt` are immutable.
3. **Temporal Integrity**: `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
4. **No Ghost Fields / Shadow Updates**: Every create validates `keys().hasAll(...)` and `keys().hasOnly(...)`; every update validates `affectedKeys().hasOnly(...)` along with full `isValid[Entity](incoming())` checks.
5. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) enforces `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
6. **Bounded Arrays & Strings**: Every string enforces `.size() <= maxLength` and every array (`subtopics`, `tags`, `options`) enforces `.size() <= MAX` and validates element types.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read**: `get /users/alice/subjects/sub1` with `auth = null`.
2. **Cross-user read**: `get /users/alice/notes/note1` with `auth.uid = "bob"`.
3. **Cross-user list**: `list /users/alice/tasks` with `auth.uid = "bob"`.
4. **Identity spoofing on create**: `create /users/bob/subjects/s1` with `{ userId: "alice", ... }`.
5. **Shadow field injection**: `create /users/bob/subjects/s1` with extra field `isAdmin: true`.
6. **Immutable `createdAt` mutation**: `update /users/bob/subjects/s1` modifying `createdAt`.
7. **Client-forged `updatedAt`**: `update /users/bob/tasks/t1` setting `updatedAt` to a past timestamp instead of `request.time`.
8. **ID Poisoning**: `create /users/bob/topics/bad$id..with.dots` violating `isValidId()`.
9. **Oversized payload string**: `create /users/bob/notes/n1` with `content` > 20,000 chars.
10. **Unbounded array overflow**: `create /users/bob/notes/n1` with 25 tags (max 15).
11. **Invalid enum value**: `create /users/bob/tasks/t1` with `status: "hacked"`.
12. **Terminal lock / invalid score**: `create /users/bob/quizAttempts/a1` with `scorePercent: 500` (> 100) or mutating an immutable `quizAttempt` via `update`.
