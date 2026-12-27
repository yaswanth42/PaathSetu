export type AiMode = 'DEMO' | 'LOCAL' | 'LIVE AI';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'student' | 'teacher';
  preferred_language: 'te' | 'en';
  education_level: string;
  preferred_subject: string;
  learning_preference: 'text' | 'audio' | 'both';
  onboarded: boolean;
}

export interface HealthInfo {
  status: string;
  app: string;
  ai_overall_mode: AiMode;
  providers: {
    llm: { mode: AiMode; provider: string };
    translation: { mode: AiMode; provider: string };
    embeddings: { mode: AiMode; provider: string };
    vector_store: string;
    ocr_tesseract_available: boolean;
    pdf_extractor: string;
  };
  note: string;
}

export interface Subject {
  id: number;
  code: string;
  name_en: string;
  name_te: string;
  description: string;
  level: string;
  is_demo: boolean;
  chapter_count: number;
}

export interface Chapter {
  id: number;
  subject_id: number;
  chapter_number: number;
  title_en: string;
  title_te: string;
  description: string;
  is_demo: boolean;
  approval_status: string;
  estimated_minutes: number;
  lesson_count: number;
  document_count: number;
  quiz_count: number;
}

export interface DocumentPage {
  page_number: number;
  extracted_text: string;
  extraction_method: string;
  word_count: number;
  warning: string;
}

export interface DocumentItem {
  id: number;
  chapter_id: number | null;
  title: string;
  filename: string;
  file_size_bytes: number;
  page_count: number;
  processing_status: 'pending' | 'processing' | 'ready' | 'partial' | 'failed';
  ocr_used: boolean;
  error_message: string;
  is_demo: boolean;
  approval_status: string;
  ai_mode: string;
  created_at?: string;
  pages?: DocumentPage[];
}

export interface DifficultTerm {
  term_en: string;
  meaning_te: string;
  note_en?: string;
  teacher_approved?: boolean;
}

export interface RealWorldExample {
  title_en: string;
  title_te: string;
  description_en: string;
  description_te: string;
}

export interface FormulaItem {
  expression: string;
  name_en?: string;
  name_te?: string;
  meaning?: string;
  variables?: string[];
  unit?: string;
}

export interface Lesson {
  id: number;
  chapter_id: number;
  document_id: number | null;
  page_number: number;
  topic_order: number;
  title_en: string;
  title_te: string;
  original_english: string;
  telugu_simple: string;
  telugu_detailed: string;
  difficult_terms: DifficultTerm[];
  real_world_examples: RealWorldExample[];
  step_by_step: { step: number; en: string; te: string }[];
  worked_examples: { problem_en: string; problem_te: string; steps: string[]; answer: string }[];
  formulas: FormulaItem[];
  key_takeaways: { en: string; te: string }[];
  check_questions: { question_en: string; question_te: string; answer_en: string; answer_te: string }[];
  exam_notes: {
    one_page_summary?: string;
    key_definitions?: { term: string; definition_en: string; explanation_te: string; exam_tip?: string; teacher_approved?: boolean }[];
    formulas?: FormulaItem[];
    units_and_symbols?: { symbol: string; name: string; unit: string }[];
    short_answer_questions?: { q_en: string; a_en: string; a_te: string }[];
    long_answer_questions?: { q_en: string; points: string[] }[];
  };
  audio_script_te: string;
  approval_status: string;
  content_source: string;
  is_demo: boolean;
  is_bookmarked: boolean;
  completion_percent: number;
  progress_status: string;
}

export interface TutorCitation {
  document_id: number;
  document_title: string;
  page_number: number;
  paragraph_index: number;
  heading?: string;
  snippet: string;
  score: number;
  verified?: boolean;
}

export interface TutorResponse {
  id: number;
  question: string;
  answer_en: string;
  answer_te: string;
  technical_terms: DifficultTerm[];
  citations: TutorCitation[];
  evidence_status: 'supported' | 'partial' | 'not_found';
  confidence_score: number;
  flagged_for_teacher: boolean;
  needs_teacher_review?: boolean;
  teacher_resolution?: string;
  resolved_by_teacher?: boolean;
  ai_mode: string;
  chapter_id?: number | null;
  document_id?: number | null;
  created_at?: string;
}

export interface ExplainSimpleResponse {
  concept_title: string;
  simpler_telugu: string;
  preserved_terms: DifficultTerm[];
  real_world_example_en: string;
  real_world_example_te: string;
  step_by_step: { step: number; en: string; te: string }[];
  follow_up_question_en: string;
  follow_up_question_te: string;
  ai_mode: string;
  needs_teacher_review: boolean;
}

export interface QuizQuestion {
  id: number;
  question_type: 'mcq' | 'true_false' | 'short_answer';
  prompt_en: string;
  prompt_te: string;
  options: string[];
  concept_tag: string;
  difficulty: string;
}

export interface Quiz {
  id: number;
  chapter_id: number;
  lesson_id: number | null;
  title: string;
  mode: string;
  is_demo: boolean;
  questions: QuizQuestion[];
}

export interface QuizFeedbackItem {
  question_id: number;
  prompt_en: string;
  prompt_te: string;
  selected_answer: string;
  correct_answer: string;
  is_correct: boolean;
  explanation_en: string;
  explanation_te: string;
  concept_tag: string;
  misconception_note_te: string;
  misconception_example: string;
  follow_up_question: {
    prompt_en?: string;
    prompt_te?: string;
    options?: string[];
    correct_answer?: string;
    explanation_te?: string;
  };
}

export interface QuizSubmitResponse {
  attempt_id: number;
  quiz_id: number;
  score: number;
  correct_count: number;
  total_questions: number;
  time_spent_seconds: number;
  weak_concepts: string[];
  feedback: QuizFeedbackItem[];
  recommended_action_en: string;
  recommended_action_te: string;
  duplicate_skipped?: boolean;
}

export interface ProgressSummary {
  total_lessons: number;
  completed_lessons: number;
  in_progress_lessons: number;
  overall_completion_percent: number;
  total_time_minutes: number;
  quiz_attempts_count: number;
  average_quiz_score: number | null;
  saved_offline_count: number;
  bookmark_count: number;
  learning_streak_days: number;
  topics_to_revise: { concept: string; label: string; missed_count: number }[];
  recent_lessons: {
    lesson_id: number;
    chapter_id: number;
    title_en: string;
    title_te: string;
    chapter_title: string;
    completion_percent: number;
    status: string;
    last_mode: string;
    last_opened_at: string | null;
  }[];
  recent_attempts: {
    id: number;
    quiz_id: number;
    score: number;
    correct_count: number;
    total_questions: number;
    weak_concepts: string[];
    created_at: string | null;
  }[];
  recommended_next: { title: string; reason: string; route: string };
  subjects_count: number;
}

export interface GlossaryTerm {
  id: number;
  subject_id: number;
  term_en: string;
  explanation_te: string;
  definition_en: string;
  formula: string;
  unit: string;
  status: string;
  is_demo: boolean;
}

export interface OfflineLessonPack {
  lesson_id: number;
  chapter_id: number;
  chapter_title: string;
  lesson: Lesson;
  quiz?: Quiz | null;
  downloaded_at: string;
  size_kb: number;
}

export interface SyncQueueItem {
  id: string;
  type: 'progress_update' | 'quiz_submit';
  payload: Record<string, unknown>;
  created_at: string;
}
