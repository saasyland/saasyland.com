export const LESSON_PROGRESS = {
  MUTATION_KEYS: {
    SAVE: ["lessonProgress", "saveLessonProgress"],
  },
  QUERY_KEYS: {
    ALL: ["lessonProgress"],
    COMPLETED_LESSONS: ["lessonProgress", "getCompletedLessons"],
    COURSE_PROGRESS: ["lessonProgress", "getCourseProgress"],
    NEW_LEARNERS: ["lessonProgress", "getNewLearners"],
  },
  SAVE_INTERVAL_MS: 15_000,
} as const
