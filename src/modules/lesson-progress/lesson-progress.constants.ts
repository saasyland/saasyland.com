export const LESSON_PROGRESS_SAVE_INTERVAL_MS = 15_000

export const LESSON_PROGRESS_MUTATION_KEYS = {
  SAVE: ["lessonProgress", "saveLessonProgress"],
} as const

export const LESSON_PROGRESS_QUERY_KEYS = {
  ALL: ["lessonProgress"],
  COMPLETED_LESSONS: ["lessonProgress", "getCompletedLessons"],
  COURSE_PROGRESS: ["lessonProgress", "getCourseProgress"],
  NEW_LEARNERS: ["lessonProgress", "getNewLearners"],
} as const
