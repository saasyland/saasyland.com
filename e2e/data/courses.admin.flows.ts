import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

const BUILD_COURSE = {
  spec: "course-admin.spec.ts",
  title: "an administrator builds a course whose free lesson visitors can watch",
} as const

const TRANSLATE_COURSE = {
  spec: "course-admin.spec.ts",
  title: "an administrator translates a course from one language control and visitors read it in their language",
} as const

export const WRITE_LESSON = {
  spec: "course-admin.spec.ts",
  title: "an administrator writes a lesson, swaps its video and adds materials that visitors download",
} as const

const ORDER_CATALOGUE = {
  spec: "course-catalogue.spec.ts",
  title: "an administrator orders the catalogue by dragging a course and with the keyboard, then deletes the selected courses together",
} as const

export const IMPORT_COURSES = {
  spec: "course-import.spec.ts",
  title: "an administrator imports the curriculum, visitors see it being recorded, and a second import changes nothing",
} as const

const FRESH_COURSE = {
  spec: "course-catalogue.spec.ts",
  title: "a course created and renamed in the admin reaches the landing page and the catalogue without a deploy",
} as const

const ORDER_CURRICULUM = {
  spec: "course-curriculum.spec.ts",
  title: "an administrator orders chapters and lessons by dragging them, a lesson into another chapter too, and visitors see the new order",
} as const

const COURSE_COVER = {
  spec: "course-catalogue.spec.ts",
  title: "an administrator uploads a course cover that the catalogue, the landing page and the course page show, then removes it",
} as const

export const CUSTOMER_KEPT_OUT = {
  spec: "course-videos.spec.ts",
  title: "lesson videos › a customer cannot open the course admin or stream a video without a signed path",
} as const

const DROP_VIDEO = {
  spec: "course-videos.spec.ts",
  title: "lesson videos › a recording that an administrator drops on a lesson uploads and waits for the encoder",
} as const

export const UPLOAD_VIDEO = {
  spec: "course-videos.spec.ts",
  title:
    "lesson videos › an administrator chooses a recording for a lesson, the encoder publishes it, the lesson plays it through a signed path and the video can be deleted",
} as const

const LIBRARY_VIDEO = {
  spec: "course-videos.spec.ts",
  title: "lesson videos › an administrator puts a video from the library on a lesson and visitors watch it",
} as const

export const TEXT_LESSON = {
  spec: "course-videos.spec.ts",
  title: "lesson videos › an administrator makes a text lesson that visitors read without a player or a recording notice",
} as const

const EDIT_LESSON_TEXT = {
  spec: "course-editing.spec.ts",
  title:
    "the details and the status of a course › an administrator writes a lesson's description and key moments, and the lesson page shows them",
} as const

const EDIT_COURSE = {
  spec: "course-editing.spec.ts",
  title:
    "the details and the status of a course › an administrator edits a course's title, summary, level and outcomes, and the course page follows",
} as const

const UNPUBLISH_COURSE = {
  spec: "course-editing.spec.ts",
  title:
    "the details and the status of a course › an administrator unpublishes a course, whose page then answers 404 and which the catalogue no longer lists",
} as const

const RENAME_CHAPTER = {
  spec: "course-editing.spec.ts",
  title: "the chapters and lessons of a course › an administrator renames a chapter, and the course page shows its new title",
} as const

const DELETE_LESSON = {
  spec: "course-editing.spec.ts",
  title:
    "the chapters and lessons of a course › an administrator deletes a lesson, whose page then answers 404 while the lesson beside it stays",
} as const

const DELETE_CHAPTER = {
  spec: "course-editing.spec.ts",
  title:
    "the chapters and lessons of a course › an administrator deletes a chapter with its lessons, and the course page keeps the other chapter",
} as const

const RENAME_MATERIAL = {
  spec: "course-editing.spec.ts",
  title: "the materials of a lesson › an administrator renames a material, and the lesson page shows its new title",
} as const

const DELETE_MATERIAL = {
  spec: "course-editing.spec.ts",
  title: "the materials of a lesson › an administrator deletes a material, and the lesson page and the download path follow",
} as const

const MATERIAL_SIZE_AND_TYPE = {
  spec: "course-editing.spec.ts",
  title: "the materials of a lesson › a material over the size limit or of a type outside the list is refused before it is uploaded",
} as const

const MATERIAL_RATE_LIMIT = {
  spec: "course-editing.spec.ts",
  title: "the materials of a lesson › a material past the per-minute limit is refused, and the lesson keeps the ones uploaded before it",
} as const

const NEW_COURSE_SLUG_TAKEN = {
  spec: "course-editing.spec.ts",
  title: "a slug already in use › a new course with a slug already in use is refused with a field error",
} as const

const COURSE_SLUG_TAKEN = {
  spec: "course-editing.spec.ts",
  title: "a slug already in use › a course edited to a slug already in use is refused and keeps its own",
} as const

const NEW_LESSON_SLUG_TAKEN = {
  spec: "course-editing.spec.ts",
  title: "a slug already in use › a new lesson with a slug its course already uses is refused with a field error",
} as const

const LESSON_SLUG_TAKEN = {
  spec: "course-editing.spec.ts",
  title: "a slug already in use › a lesson edited to a slug its course already uses is refused with a field error",
} as const

const EXPORT_COURSES = {
  spec: "course-editing.spec.ts",
  title: "the file of a course › an administrator exports every course in one file",
} as const

const EXPORT_COURSE = {
  spec: "course-editing.spec.ts",
  title: "the file of a course › an administrator exports one course, and its file brings the deleted course back and then changes nothing",
} as const

const COURSE_FUNCTIONS_REFUSED = {
  spec: "course-permissions.spec.ts",
  title:
    "a customer and a signed-out visitor are refused by every course, chapter, lesson, material, import and export server function, and nothing changes",
} as const

const VIDEO_FUNCTIONS_REFUSED = {
  spec: "course-permissions.spec.ts",
  title: "a customer and a signed-out visitor are refused by every upload and video server function, and nothing changes",
} as const

const RESUME_UPLOAD = {
  spec: "course-videos.spec.ts",
  title: "an interrupted upload › an upload cut off midway continues from the parts already stored when the same file is chosen again",
} as const

export const COURSES_ADMIN_FLOWS = [
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-courses-grid",
    outcome:
      "/admin/courses finds a course by its slug, filters the catalogue by status on the server and shows the filtered empty state, and keeps a hidden column and the page size after a reload, rendered by the server with no second request for the rows, until the layout is reset",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-admin.spec.ts",
        title:
          "an administrator finds a course by its slug, filters the catalogue by status, hides a column, shows the largest page and gets that layout from the server after a reload",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-course-menu",
    outcome:
      "A course's ⋯ menu opens its public page in a new tab once it is published, copies its link, opens its editor and deletes it after a confirmation",
    status: FLOW_STATUS.COVERED,
    tests: [BUILD_COURSE],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-create-course",
    outcome:
      "The admin creates a published course with a chapter and a free lesson, puts a video from the library on it, and a visitor plays that lesson",
    status: FLOW_STATUS.COVERED,
    tests: [
      BUILD_COURSE,
      {
        spec: "course-admin.spec.ts",
        title:
          "a new course's editor opens without a request for the list the administrator left, and the list shows the course when it is opened again",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-translate-course",
    outcome:
      "The admin fills a course in another language from the form's language control and in the all-languages panel, and the course page shows each translation",
    status: FLOW_STATUS.COVERED,
    tests: [TRANSLATE_COURSE],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-edit-lesson",
    outcome: "The admin writes a lesson's description and key moments, and the lesson page shows them",
    status: FLOW_STATUS.COVERED,
    tests: [EDIT_LESSON_TEXT],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-replace-video",
    outcome: "A lesson without a video shows visitors the recording notice, and putting a video from the library on it plays the video",
    status: FLOW_STATUS.COVERED,
    tests: [WRITE_LESSON, LIBRARY_VIDEO],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-upload-material",
    outcome: "A file the admin uploads to a free lesson can be downloaded by a visitor",
    status: FLOW_STATUS.COVERED,
    tests: [WRITE_LESSON],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-link-material",
    outcome: "A link the admin adds to a lesson appears on the lesson page with its address",
    status: FLOW_STATUS.COVERED,
    tests: [WRITE_LESSON],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-delete-course",
    outcome: "Deleting a course removes it from the table, and its materials' download paths answer 404",
    status: FLOW_STATUS.COVERED,
    tests: [BUILD_COURSE, WRITE_LESSON],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-import-courses",
    outcome:
      "The admin checks a course file in a dry run, imports it, visitors find its courses being recorded, and importing the same file again changes nothing",
    status: FLOW_STATUS.COVERED,
    tests: [IMPORT_COURSES],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-export-courses",
    outcome: "The admin exports every course, or one, as a JSON file that imports back into a site without changes",
    status: FLOW_STATUS.COVERED,
    tests: [EXPORT_COURSES, EXPORT_COURSE],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-update-course",
    outcome: "The admin edits a course's title, summary, level, outcomes and status, the course page follows, and unpublishing hides it",
    status: FLOW_STATUS.COVERED,
    tests: [EDIT_COURSE, UNPUBLISH_COURSE],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-course-cover",
    outcome:
      "The admin uploads a cover for a course, and /courses, the landing page's course block and the course page with its link preview show it; removing it after a confirmation brings back the icon on a teal glow",
    status: FLOW_STATUS.COVERED,
    tests: [COURSE_COVER],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-course-live",
    outcome:
      "A course the admin publishes, moves to the top and renames shows its new title on the landing page and on /courses without a deploy",
    status: FLOW_STATUS.COVERED,
    tests: [FRESH_COURSE],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-reorder-courses",
    outcome:
      "Dragging a course by its handle, or pressing the down or up arrow on its focused handle, moves it in /admin/courses, keeps the new place after a reload and changes its place on /courses",
    status: FLOW_STATUS.COVERED,
    tests: [ORDER_CATALOGUE],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-delete-selected-courses",
    outcome: "Selecting courses and pressing Delete in the selection bar removes all of them after one confirmation",
    status: FLOW_STATUS.COVERED,
    tests: [ORDER_CATALOGUE],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-edit-chapter",
    outcome: "Renaming a chapter shows its new title on the course page",
    status: FLOW_STATUS.COVERED,
    tests: [RENAME_CHAPTER],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-reorder-chapters",
    outcome: "Dragging a chapter, with the mouse or the keyboard, moves it with its lessons, and the course follows after a reload",
    status: FLOW_STATUS.COVERED,
    tests: [ORDER_CURRICULUM],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-delete-chapter",
    outcome: "Deleting a chapter removes it and its lessons from the course",
    status: FLOW_STATUS.COVERED,
    tests: [DELETE_CHAPTER],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-reorder-lessons",
    outcome:
      "Dragging a lesson, with the mouse or the keyboard, moves it within its chapter or into another one, and the lesson page's previous and next links follow",
    status: FLOW_STATUS.COVERED,
    tests: [ORDER_CURRICULUM],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-delete-lesson",
    outcome: "Deleting a lesson removes it from the course, and its page answers 404",
    status: FLOW_STATUS.COVERED,
    tests: [DELETE_LESSON],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-move-material",
    outcome: "Dragging a material by its handle above another one changes its place on the lesson page",
    status: FLOW_STATUS.COVERED,
    tests: [WRITE_LESSON],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-edit-material",
    outcome: "Renaming a material from its ⋯ menu changes its title on the lesson page",
    status: FLOW_STATUS.COVERED,
    tests: [RENAME_MATERIAL],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-delete-material",
    outcome: "Deleting a material removes it from the lesson, and its download path answers 404",
    status: FLOW_STATUS.COVERED,
    tests: [DELETE_MATERIAL],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-upload-limits",
    outcome: "A file over the size limit or of a type outside the allowed list is refused, and so are uploads over the per-minute limit",
    status: FLOW_STATUS.COVERED,
    tests: [MATERIAL_SIZE_AND_TYPE, MATERIAL_RATE_LIMIT],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-slug-taken",
    outcome: "A course or lesson slug already in use is refused with a field error",
    status: FLOW_STATUS.COVERED,
    tests: [NEW_COURSE_SLUG_TAKEN, COURSE_SLUG_TAKEN, NEW_LESSON_SLUG_TAKEN, LESSON_SLUG_TAKEN],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-courses-refused",
    outcome:
      "A customer and a signed-out visitor are refused by every course, chapter, lesson, material, import and export server function, and nothing changes",
    status: FLOW_STATUS.COVERED,
    tests: [COURSE_FUNCTIONS_REFUSED],
  },
  {
    feature: FLOW_FEATURE.ADMIN_VIDEOS,
    id: "admin-upload-video",
    outcome:
      "The admin drops a recording file on a lesson or chooses it, it uploads in parts and waits for the encoder, and once encoded the lesson editor plays it through a signed playlist whose segments may be cached, while a forged signature is refused",
    status: FLOW_STATUS.COVERED,
    tests: [DROP_VIDEO, UPLOAD_VIDEO],
  },
  {
    feature: FLOW_FEATURE.ADMIN_VIDEOS,
    id: "admin-delete-video",
    outcome: "Deleting a lesson's only video removes it and shows visitors the recording notice again",
    status: FLOW_STATUS.COVERED,
    tests: [UPLOAD_VIDEO],
  },
  {
    feature: FLOW_FEATURE.ADMIN_VIDEOS,
    id: "admin-text-lesson",
    outcome: "The admin adds a lesson without a video, which the curriculum lists as a text lesson",
    status: FLOW_STATUS.COVERED,
    tests: [TEXT_LESSON],
  },
  {
    feature: FLOW_FEATURE.ADMIN_VIDEOS,
    id: "admin-resume-upload",
    outcome: "An upload cut off midway continues from the parts already stored when the same file is chosen again",
    status: FLOW_STATUS.COVERED,
    tests: [RESUME_UPLOAD],
  },
  {
    feature: FLOW_FEATURE.ADMIN_VIDEOS,
    id: "admin-videos-refused",
    outcome: "A customer and a signed-out visitor are refused by every upload and video server function, and nothing changes",
    status: FLOW_STATUS.COVERED,
    tests: [VIDEO_FUNCTIONS_REFUSED, CUSTOMER_KEPT_OUT],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-course-unsaved-changes",
    outcome:
      "Leaving a course's editor with details that are not saved asks first and Keep editing stays with them; once they are saved, the admin leaves without being asked",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-unsaved-changes.spec.ts",
        title: "the course editor asks before unsaved details are lost, and lets the admin leave once they are saved",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-lesson-unsaved-changes",
    outcome:
      "Leaving a lesson's editor with changes that are not saved asks first and Keep editing stays with them; once the lesson is saved, the admin leaves without being asked",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-unsaved-changes.spec.ts",
        title: "the lesson editor asks before unsaved changes are lost, and lets the admin leave once the lesson is saved",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_COURSES,
    id: "admin-courses-table-address",
    outcome:
      "The table of courses that is filtered, sorted and on its second page shows the same rows after a reload, from a link opened in a browser without the saved layout and with the back button",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "course-admin.spec.ts", title: "the courses table keeps its filter, sorting and page in the address" }],
  },
] as const satisfies readonly E2e["flow"][]
