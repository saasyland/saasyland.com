import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { TIME } from "~/src/modules/_core/constants/time"
import { COURSE } from "~/src/modules/course/course.constants"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON_PROGRESS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { VIDEO } from "~/src/modules/video/video.constants"

import { renditionName } from "~/src/lib/docs/repository-facts"

export const COURSE_FACTS = {
  angularprojectsAccess: COURSE_PLATFORMS.angularprojectsAccess,
  attachmentFileTypes: LESSON_ATTACHMENT.EXTENSIONS,
  attachmentMaxMegabytes: LESSON_ATTACHMENT.MAX_MEGABYTES,
  attachmentUploadsPerMinute: LESSON_ATTACHMENT.UPLOAD_RATE_LIMIT.max,
  audioBitrate: VIDEO.AUDIO.BITRATE,
  audioSampleRate: VIDEO.AUDIO.SAMPLE_RATE,
  courseCoverHeight: COURSE.COVER.SIZE.height,
  courseCoverMaxMegabytes: COURSE.LIMITS.coverMaxMegabytes,
  courseCoverSourceTypes: Object.keys(COURSE.COVER.SOURCE_TYPES),
  courseCoverUploadsPerMinute: COURSE.COVER.UPLOAD_RATE_LIMIT.max,
  courseCoverWidth: COURSE.COVER.SIZE.width,
  courseCoverWidths: COURSE.COVER.WIDTHS.map(String),
  courseDocumentFormat: COURSE.DOCUMENT.FORMAT,
  courseDocumentMaxLength: COURSE.DOCUMENT_MAX_LENGTH,
  courseDocumentVersion: COURSE.DOCUMENT.VERSION,
  courseIcons: COURSE.ICONS,
  courseImportProblemsMax: COURSE.IMPORT_PROBLEMS_MAX,
  courseImportsPerMinute: COURSE.IMPORT_RATE_LIMIT.max,
  courseLevels: COURSE.LEVELS,
  courseShowcaseCourses: COURSE.SHOWCASE.COURSES,
  courseShowcaseLessons: COURSE.SHOWCASE.LESSONS,
  courseShowcasePhoneLessons: COURSE.SHOWCASE.PHONE_LESSONS,
  courseStaleMinutes: COURSE.STALE_MS / TIME.MILLISECONDS_PER_MINUTE,
  lessonDescriptionMaxLength: LESSON.DESCRIPTION_MAX_LENGTH,
  lessonFormats: LESSON.FORMATS,
  lessonKeyMomentsMaxItems: LESSON.KEY_MOMENTS_MAX_ITEMS,
  lessonPlaybackStaleHours: LESSON.PLAYBACK_STALE_MS / TIME.MILLISECONDS_PER_HOUR,
  lessonProgressSaveSeconds: LESSON_PROGRESS.SAVE_INTERVAL_MS / TIME.MILLISECONDS_PER_SECOND,
  posterSmallWidth: VIDEO.POSTER.SMALL_WIDTH,
  posterWidth: VIDEO.POSTER.WIDTH,
  reactprojectsAccess: COURSE_PLATFORMS.reactprojectsAccess,
  signedDownloadHours: LESSON_ATTACHMENT.DOWNLOAD_TTL_SECONDS / TIME.SECONDS_PER_HOUR,
  signedMediaHours: VIDEO.PLAYBACK.TTL_SECONDS / TIME.SECONDS_PER_HOUR,
  storyboardIntervalSeconds: VIDEO.STORYBOARD.MIN_INTERVAL_SECONDS,
  storyboardMaxTiles: VIDEO.STORYBOARD.MAX_FRAMES,
  teamSeatsAccess: COURSE_PLATFORMS.teamSeatsAccess,
  videoKeyframeSeconds: VIDEO.KEYFRAME_SECONDS,
  videoLibraryPageSize: VIDEO.LIBRARY_PAGE_SIZE,
  videoLowerRenditions: VIDEO.LOWER_RENDITION_HEIGHTS.map((height) => renditionName(height)),
  videoQualityCrf: VIDEO.QUALITY_CRF,
  videoSegmentSeconds: VIDEO.SEGMENT_SECONDS,
  videoTopRendition: renditionName(VIDEO.MAX_RENDITION_HEIGHT),
  videoUploadConcurrency: VIDEO_UPLOAD.CONCURRENCY,
  videoUploadFileTypes: VIDEO_UPLOAD.EXTENSIONS,
  videoUploadMaxGigabytes: VIDEO_UPLOAD.MAX_GIGABYTES,
  videoUploadPartAttempts: VIDEO_UPLOAD.PART.ATTEMPTS,
  videoUploadPartMegabytes: VIDEO_UPLOAD.PART.MEGABYTES,
  videoUploadPollSeconds: VIDEO_UPLOAD.POLL_MS / TIME.MILLISECONDS_PER_SECOND,
  videoUploadsPerMinute: VIDEO_UPLOAD.RATE_LIMIT.max,
}
