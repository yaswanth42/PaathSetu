import type {
  Chapter,
  DocumentItem,
  ExplainSimpleResponse,
  GlossaryTerm,
  HealthInfo,
  Lesson,
  ProgressSummary,
  Quiz,
  QuizSubmitResponse,
  Subject,
  TutorResponse,
  User,
} from '../types';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
const TOKEN_KEY = 'paathasetu_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || errBody.message || detail;
    } catch {
      // ignore non-json errors
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthInfo>('/api/health'),

  // Auth
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'teacher';
    preferred_language: 'te' | 'en';
    education_level: string;
    preferred_subject: string;
    learning_preference: 'text' | 'audio' | 'both';
  }) =>
    request<{ access_token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<User>('/api/auth/me'),
  updatePreferences: (payload: Partial<Pick<User, 'preferred_language' | 'education_level' | 'preferred_subject' | 'learning_preference' | 'onboarded'>>) =>
    request<User>('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Subjects & Chapters
  getSubjects: () => request<Subject[]>('/api/subjects'),
  getChapters: (subjectId: number) => request<Chapter[]>(`/api/subjects/${subjectId}/chapters`),
  getGlossary: (subjectId: number) => request<GlossaryTerm[]>(`/api/subjects/${subjectId}/glossary`),

  // Documents
  uploadDocument: (file: File, title: string, chapterId: number) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', title);
    fd.append('chapter_id', String(chapterId));
    return request<DocumentItem>('/api/documents/upload', { method: 'POST', body: fd });
  },
  getDocuments: (chapterId?: number) =>
    request<DocumentItem[]>(`/api/documents${chapterId ? `?chapter_id=${chapterId}` : ''}`),
  getDocument: (id: number) => request<DocumentItem>(`/api/documents/${id}`),

  // Lessons
  getLessons: (chapterId?: number, bookmarkedOnly = false) => {
    const params = new URLSearchParams();
    if (chapterId) params.set('chapter_id', String(chapterId));
    if (bookmarkedOnly) params.set('bookmarked_only', 'true');
    const qs = params.toString();
    return request<Lesson[]>(`/api/lessons${qs ? `?${qs}` : ''}`);
  },
  getLesson: (id: number) => request<Lesson>(`/api/lessons/${id}`),
  generateLesson: (payload: { chapter_id: number; document_id?: number; page_number: number; topic_title?: string }) =>
    request<Lesson>('/api/lessons/generate', { method: 'POST', body: JSON.stringify(payload) }),
  toggleBookmark: (lessonId: number) =>
    request<{ lesson_id: number; bookmarked: boolean }>(`/api/lessons/${lessonId}/bookmark`, { method: 'POST' }),

  // AI Tutor
  askTutor: (payload: { question: string; chapter_id?: number; document_id?: number; preferred_language: 'te' | 'en' }) =>
    request<TutorResponse>('/api/tutor/ask', { method: 'POST', body: JSON.stringify(payload) }),
  explainSimply: (payload: { concept_title: string; original_english: string; chapter_id?: number; lesson_id?: number }) =>
    request<ExplainSimpleResponse>('/api/tutor/explain-simply', { method: 'POST', body: JSON.stringify(payload) }),
  getTutorHistory: (chapterId?: number) =>
    request<TutorResponse[]>(`/api/tutor/history${chapterId ? `?chapter_id=${chapterId}` : ''}`),

  // Exam Ready
  getExamNotes: (chapterId: number, lessonId?: number) =>
    request<{
      chapter_id: number;
      chapter_title: string;
      chapter_title_te: string;
      is_demo: boolean;
      one_page_summary: string[];
      key_definitions: { term: string; definition_en: string; explanation_te: string; exam_tip?: string; teacher_approved?: boolean }[];
      formulas: { expression: string; meaning?: string; unit?: string; name_en?: string }[];
      units_and_symbols: { symbol: string; name: string; unit: string }[];
      approved_glossary_count: number;
    }>('/api/exam/notes', { method: 'POST', body: JSON.stringify({ chapter_id: chapterId, lesson_id: lessonId }) }),
  getExamQuestions: (chapterId: number, lessonId?: number) =>
    request<{
      chapter_id: number;
      short_answer_questions: { q_en: string; a_en: string; a_te: string; topic: string }[];
      long_answer_questions: { q_en: string; points: string[]; topic: string }[];
    }>('/api/exam/questions', { method: 'POST', body: JSON.stringify({ chapter_id: chapterId, lesson_id: lessonId }) }),
  getQuiz: (chapterId: number, mode: 'check' | 'exam' = 'exam') =>
    request<Quiz>('/api/exam/quiz', { method: 'POST', body: JSON.stringify({ chapter_id: chapterId, mode }) }),
  submitQuiz: (
    quizId: number,
    payload: { answers: { question_id: number; selected_answer: string }[]; time_spent_seconds: number; client_submission_id?: string }
  ) =>
    request<QuizSubmitResponse>(`/api/exam/quiz/${quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Progress
  getProgress: () => request<ProgressSummary>('/api/progress'),
  updateProgress: (payload: {
    chapter_id: number;
    lesson_id: number;
    status: 'not_started' | 'in_progress' | 'completed';
    completion_percent: number;
    time_spent_seconds: number;
    last_mode: 'learn' | 'exam';
  }) => request('/api/progress/update', { method: 'POST', body: JSON.stringify(payload) }),
  recordDownload: (payload: { lesson_id: number; chapter_id: number; pack_size_kb: number }) =>
    request('/api/progress/downloads', { method: 'POST', body: JSON.stringify(payload) }),

  // Teacher
  getTeacherMaterials: () =>
    request<{
      documents: DocumentItem[];
      lessons: { id: number; chapter_id: number; page_number: number; title_en: string; title_te: string; telugu_simple: string; approval_status: string; content_source: string; is_demo: boolean }[];
    }>('/api/teacher/documents'),
  submitTeacherReview: (payload: { target_type: 'lesson' | 'document' | 'glossary' | 'tutor_question'; target_id: number; status: 'draft' | 'pending_review' | 'approved' | 'rejected'; notes?: string }) =>
    request('/api/teacher/reviews', { method: 'POST', body: JSON.stringify(payload) }),
  getTeacherGlossary: () => request<GlossaryTerm[]>('/api/teacher/glossary'),
  saveGlossaryTerm: (payload: Partial<GlossaryTerm> & { subject_id: number; term_en: string; explanation_te: string }) =>
    request<GlossaryTerm>('/api/teacher/glossary', { method: 'POST', body: JSON.stringify(payload) }),
  getFlaggedQuestions: () =>
    request<{ id: number; question: string; evidence_status: string; confidence_score: number; flagged_for_teacher: boolean; resolved_by_teacher: boolean; teacher_resolution: string; created_at: string }[]>('/api/teacher/flagged-questions'),
  resolveFlaggedQuestion: (id: number, resolution_text: string) =>
    request(`/api/teacher/flagged-questions/${id}/resolve`, { method: 'POST', body: JSON.stringify({ resolution_text }) }),
  getTeacherAnalytics: () =>
    request<{
      students_count: number;
      lessons_count: number;
      approved_lessons: number;
      approved_glossary_terms: number;
      quiz_attempts_total: number;
      average_student_quiz_score: number | null;
      lesson_completions_total: number;
      unresolved_flagged_questions: number;
    }>('/api/teacher/analytics'),
};
