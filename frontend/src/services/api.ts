import {
  InspectURLResponse,
  CourseResponse,
  CourseDetailResponse,
  LessonDetailResponse,
  QuizResponse,
  QuizResultResponse,
  PlacementResultResponse,
  LearningPlanResponse,
  DueRevisionResponse,
  FlashcardResponse,
  TutorChatResponse,
  ProcessingJobResponse,
  UserStatsResponse,
  SettingsResponse
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ? String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, '') : '') + '/api';

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      ...options,
    });

    if (!res.ok) {
      let errMsg = `Request failed (${res.status})`;
      try {
        const errorData = await res.json();
        if (errorData.detail) {
          if (typeof errorData.detail === 'string') {
            errMsg = errorData.detail;
          } else if (Array.isArray(errorData.detail)) {
            errMsg = errorData.detail.map((e: any) => e.msg || String(e)).join(', ');
          } else {
            errMsg = JSON.stringify(errorData.detail);
          }
        }
      } catch (_) {}
      throw new Error(errMsg);
    }

    return res.json();
  } catch (err: any) {
    if (err.name === 'TypeError' || err.message?.includes('fetch') || err.message?.includes('NetworkError')) {
      throw new Error('Unable to connect to server. Please check your connection.');
    }
    throw err;
  }
}

export const api = {
  // Config & Demo Mode
  getConfig: () =>
    request<{ demo_mode: boolean; app_name: string; version: string }>('/config'),

  // Course Inspection & Creation
  inspectURL: (url: string) =>
    request<InspectURLResponse>('/courses/inspect', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  generateCourse: (data: {
    url: string;
    selected_video_ids?: string[];
    knowledge_level: string;
    daily_minutes: number;
    target_days?: number;
    model_override?: string;
  }) =>
    request<ProcessingJobResponse>('/courses/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Course Management
  getCourses: () => request<CourseResponse[]>('/courses'),
  getCourseDetail: (id: number) => request<CourseDetailResponse>(`/courses/${id}`),
  deleteCourse: (id: number) => request<{ message: string }>(`/courses/${id}`, { method: 'DELETE' }),

  // Lessons
  getLessonDetail: (id: number) => request<LessonDetailResponse>(`/lessons/${id}`),
  toggleLessonComplete: (id: number) =>
    request<{ id: number; is_completed: boolean }>(`/lessons/${id}/complete`, { method: 'POST' }),
  addPersonalNote: (lessonId: number, noteMarkdown: string, timestampSeconds?: number) =>
    request<any>(`/lessons/${lessonId}/personal-notes`, {
      method: 'POST',
      body: JSON.stringify({ note_markdown: noteMarkdown, timestamp_seconds: timestampSeconds }),
    }),
  deletePersonalNote: (noteId: number) =>
    request<any>(`/lessons/personal-notes/${noteId}`, { method: 'DELETE' }),
  toggleBookmark: (lessonId: number, timestampSeconds: number, title?: string, note?: string) =>
    request<{ is_bookmarked: boolean }>(`/lessons/${lessonId}/bookmarks`, {
      method: 'POST',
      body: JSON.stringify({ timestamp_seconds: timestampSeconds, title, note }),
    }),

  // Roadmap
  getRoadmap: (courseId: number) => request<LearningPlanResponse>(`/courses/${courseId}/roadmap`),
  adjustRoadmap: (courseId: number, data: { daily_minutes?: number; skipped_lesson_ids?: number[] }) =>
    request<LearningPlanResponse>(`/courses/${courseId}/roadmap/adjust`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Quizzes & Placement Test
  getQuiz: (quizId: number) => request<QuizResponse>(`/quizzes/${quizId}`),
  getLessonQuiz: (lessonId: number) => request<QuizResponse>(`/quizzes/lesson/${lessonId}`),
  getPlacementQuiz: (courseId: number) => request<QuizResponse>(`/quizzes/placement/${courseId}`),
  submitQuiz: (quizId: number, answers: Record<number, any>) =>
    request<QuizResultResponse>(`/quizzes/${quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),
  submitPlacementTest: (courseId: number, answers: Record<number, any>) =>
    request<PlacementResultResponse>(`/quizzes/placement/${courseId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  // Flashcards & Revision
  getDueFlashcards: (courseId?: number) =>
    request<DueRevisionResponse>(`/flashcards/due${courseId ? `?course_id=${courseId}` : ''}`),
  getCourseFlashcards: (courseId: number) => request<FlashcardResponse[]>(`/flashcards/course/${courseId}`),
  reviewFlashcard: (flashcardId: number, rating: number) =>
    request<FlashcardResponse>(`/flashcards/${flashcardId}/review`, {
      method: 'POST',
      body: JSON.stringify({ rating }),
    }),

  // AI Tutor
  chatWithTutor: (data: {
    course_id: number;
    message: string;
    lesson_id?: number;
    conversation_id?: number;
    mode?: string;
  }) =>
    request<TutorChatResponse>('/tutor/chat', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getConversations: (courseId: number) => request<any[]>(`/tutor/conversations/${courseId}`),

  // Jobs
  getJobStatus: (jobId: string) => request<ProcessingJobResponse>(`/jobs/${jobId}`),

  // Stats
  getDashboardStats: () => request<UserStatsResponse>('/stats/dashboard'),

  // Settings
  getSettings: () => request<SettingsResponse>('/settings'),
  updateSettings: (data: any) =>
    request<SettingsResponse>('/settings', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getBackupUrl: () => `${API_BASE}/settings/backup`,
  restoreBackup: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/settings/restore`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Failed to restore backup');
    return res.json();
  },
};
