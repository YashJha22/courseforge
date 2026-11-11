export interface VideoPreviewItem {
  video_id: string;
  title: string;
  duration_seconds: number;
  duration_formatted: string;
  order_index: number;
  thumbnail_url?: string;
  has_captions: boolean;
  caption_languages: string[];
  chapters?: Array<{ title: string; start_seconds: number; end_seconds: number }>;
}

export interface InspectURLResponse {
  url: string;
  title: string;
  description?: string;
  is_playlist: boolean;
  channel_name?: string;
  thumbnail_url?: string;
  total_videos: number;
  total_duration_seconds: number;
  total_duration_formatted: string;
  videos: VideoPreviewItem[];
}

export interface LessonSummary {
  id: number;
  module_id: number;
  order_index: number;
  title: string;
  summary?: string;
  estimated_minutes: number;
  primary_video_id?: string;
  video_start_seconds: number;
  video_end_seconds?: number;
  is_completed: boolean;
  is_skipped: boolean;
}

export interface ModuleResponse {
  id: number;
  course_id: number;
  order_index: number;
  title: string;
  description?: string;
  estimated_minutes: number;
  lessons: LessonSummary[];
}

export interface CourseResponse {
  id: number;
  title: string;
  description?: string;
  source_url: string;
  is_playlist: boolean;
  channel_name?: string;
  thumbnail_url?: string;
  total_duration_seconds: number;
  difficulty_level: string;
  total_modules: number;
  total_lessons: number;
  completed_lessons: number;
  completion_percentage: number;
  created_at: string;
}

export interface CourseDetailResponse extends CourseResponse {
  modules: ModuleResponse[];
  learning_objectives: string[];
  prerequisites: string[];
}

export interface LessonNoteResponse {
  content_markdown: string;
  core_concepts: string[];
  definitions: Array<{ term: string; definition: string }>;
  examples: Array<{ title: string; code_or_steps: string; explanation: string }>;
  pitfalls: string[];
  takeaways: string[];
  timestamps: Array<{ timestamp_seconds: number; label: string }>;
  practice_exercises: Array<{ task: string; hint?: string }>;
}

export interface LessonDetailResponse extends LessonSummary {
  course_id: number;
  course_title: string;
  module_title: string;
  video_title?: string;
  transcript_text?: string;
  transcript_chunks: Array<{ start_seconds: number; end_seconds: number; text: string }>;
  note?: LessonNoteResponse;
  is_bookmarked: boolean;
  personal_notes: Array<{
    id: number;
    timestamp_seconds?: number;
    note_markdown: string;
    created_at: string;
  }>;
}

export interface QuestionResponse {
  id: number;
  quiz_id: number;
  question_text: string;
  question_type: string;
  options: string[];
  timestamp_reference?: number;
  video_id?: string;
  difficulty: string;
}

export interface QuizResponse {
  id: number;
  course_id: number;
  module_id?: number;
  lesson_id?: number;
  title: string;
  quiz_type: string;
  questions: QuestionResponse[];
}

export interface QuestionEvaluation {
  question_id: number;
  is_correct: boolean;
  user_answer: any;
  correct_answer: any;
  explanation: string;
  timestamp_reference?: number;
  video_id?: string;
}

export interface QuizResultResponse {
  quiz_id: number;
  score: number;
  total_questions: number;
  percentage: number;
  passed: boolean;
  evaluations: QuestionEvaluation[];
  weak_topics: string[];
}

export interface PlacementResultResponse {
  overall_score_percentage: number;
  module_scores: Record<number, number>;
  strong_modules: number[];
  weak_modules: number[];
  recommended_skip_lesson_ids: number[];
}

export interface LearningPlanDayResponse {
  id: number;
  day_number: number;
  is_rest_day: boolean;
  estimated_minutes: number;
  is_completed: boolean;
  lessons: LessonSummary[];
}

export interface LearningPlanResponse {
  id: number;
  course_id: number;
  knowledge_level: string;
  daily_minutes: number;
  total_days: number;
  days: LearningPlanDayResponse[];
}

export interface FlashcardResponse {
  id: number;
  course_id: number;
  lesson_id?: number;
  front_prompt: string;
  back_response: string;
  card_type: string;
  topic?: string;
  repetition_number: number;
  interval_days: number;
  ease_factor: number;
  next_review_date: string;
  is_due: boolean;
}

export interface DueRevisionResponse {
  total_due: number;
  due_cards: FlashcardResponse[];
  weak_topics: Array<{ topic: string; count: number }>;
}

export interface Citation {
  video_id?: string;
  video_title?: string;
  lesson_id?: number;
  timestamp_seconds?: number;
  timestamp_formatted?: string;
  snippet?: string;
}

export interface TutorChatResponse {
  conversation_id: number;
  reply: string;
  citations: Citation[];
}

export interface ProcessingJobResponse {
  id: string;
  course_id?: number;
  status: string;
  current_step: string;
  progress_percent: number;
  logs: string[];
  error_message?: string;
}

export interface UserStatsResponse {
  total_courses: number;
  completed_courses: number;
  total_lessons_completed: number;
  total_study_minutes: number;
  current_streak_days: number;
  total_flashcards_reviewed: number;
  due_flashcards_count: number;
  recent_activity: Array<{
    course_id: number;
    title: string;
    channel_name?: string;
    timestamp: string;
  }>;
}

export interface SettingsResponse {
  ollama_base_url: string;
  default_llm_model: string;
  available_ollama_models: string[];
  openai_api_base: string;
  openai_model: string;
  active_provider: string;
  whisper_fallback_enabled: boolean;
  whisper_model_size: string;
  has_openai_key?: boolean;
}
