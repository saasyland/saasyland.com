import { CUSTOMER_KEPT_OUT, IMPORT_COURSES, TEXT_LESSON, UPLOAD_VIDEO, WRITE_LESSON } from "~/e2e/data/courses.admin.flows"
import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

const PAID_MATERIALS = {
  spec: "course-materials.spec.ts",
  title: "lesson materials › a Complete licence holder downloads a paid lesson's materials and sees a lesson being recorded",
} as const

const COMPLETE_LEARNER = {
  spec: "course-pages.spec.ts",
  title: "lesson pages for each viewer › a Complete learner sees what each kind of lesson offers",
} as const

const DRAFT_COURSE_HIDDEN = {
  spec: "course-editing.spec.ts",
  title: "the details and the status of a course › a draft course answers 404 to visitors and customers",
} as const

const DRAFT_LESSON_HIDDEN = {
  spec: "course-editing.spec.ts",
  title:
    "the details and the status of a course › a draft lesson answers 404 to visitors and customers, and the lessons beside it do not list it",
} as const

export const COURSES_FLOWS = [
  {
    feature: FLOW_FEATURE.COURSES,
    id: "course-sitemap",
    outcome:
      "Search engines find the catalogue, every published course and every lesson a signed-out visitor may watch in the course sitemap, in every locale with the day each last changed, and no other lesson",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-seo.spec.ts",
        title:
          "the course sitemap lists the catalogue, the course and its free lesson in every locale with the day each last changed, and no lesson a visitor may not watch",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "course-structured-data",
    outcome:
      "A course page describes its course as a Course with a breadcrumb through the catalogue in structured data in its language, a lesson a visitor may watch is a WebPage with a breadcrumb through the catalogue and its course, the catalogue is a CollectionPage listing the courses, and a lesson that needs an account or a licence, or is being recorded, carries noindex",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-seo.spec.ts",
        title:
          "a course page describes its course and its place under the catalogue in structured data, and a lesson outside the sitemap stays out of search results",
      },
      {
        spec: "course-seo.spec.ts",
        title: "a lesson a visitor may watch is a web page whose breadcrumb leads through the catalogue and its course, in its language",
      },
      {
        spec: "course-seo.spec.ts",
        title:
          "the course catalogue is a collection page whose main entity lists the published courses, under the home page in its breadcrumb",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "watch-free-lesson",
    outcome: "A visitor finds the course on /courses, starts it and watches the free lesson through a signed playlist",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "courses.spec.ts", title: "courses › a visitor finds the course and watches its free lesson" }],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "lesson-opens-at-once",
    outcome:
      "A visitor who rests the pointer on a lesson in the curriculum or on the next lesson opens it at once, with its player and without a second request for the stream",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "courses.spec.ts",
        title:
          "courses › a lesson the pointer rests on, in the curriculum or as the next lesson, opens with its player while every server function is held",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "account-lesson",
    outcome:
      "A visitor who opens an account lesson is invited to create a free account, and one who has an account signs in from it and comes back to watch it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "courses.spec.ts",
        title:
          "courses › a visitor is invited to create a free account on an account lesson, and one who has an account signs in and comes back to watch it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "paid-lesson-offer",
    outcome:
      "A paid lesson prices Complete, and its offer on /app/license keeps the lesson; a guest gets there through sign-up or signs in instead",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-access.spec.ts",
        title: "course access through a licence › a customer without Complete is offered it on a paid lesson",
      },
      {
        spec: "course-access.spec.ts",
        title: "a visitor sees the price on a paid lesson, and one who has Complete signs in and comes back to it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "paid-lesson-back-after-checkout",
    outcome:
      "A guest who buys Complete from a paid lesson signs up, checks out and is offered the way back to the lesson once the licence is active",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "checkout-funnel.spec.ts",
        title:
          "checkout funnel › a paid lesson's offer carries the lesson through sign-up and checkout, and comes back to it once the licence is active",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "locked-courses-in-app",
    outcome:
      "/app/license tells a customer without Complete how many lessons in how many courses they cannot open yet, with a link to each course",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-access.spec.ts",
        title: "course access through a licence › a customer without Complete sees the locked courses beside the licence offer",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "complete-watches-paid",
    outcome: "A Complete licence holder streams a paid lesson through a signed playlist",
    status: FLOW_STATUS.COVERED,
    tests: [COMPLETE_LEARNER],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "agency-watches-paid",
    outcome: "An Agency licence holder opens and streams every paid lesson",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-licences.spec.ts",
        title:
          "paid lessons for each licence › an Agency licence holder opens every paid lesson, streams its recording and downloads its materials",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "core-refused-paid",
    outcome: "A Core licence holder is offered Complete on a paid lesson and receives no signed playlist",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-licences.spec.ts",
        title: "paid lessons for each licence › a Core licence holder is offered Complete on a paid lesson and receives no playlist",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "refunded-loses-lessons",
    outcome: "A refunded or revoked Complete licence no longer opens paid lessons or their materials",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-licences.spec.ts",
        title: "paid lessons for each licence › a refunded Complete licence no longer opens a paid lesson or its materials",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "admin-watches-every-lesson",
    outcome: "An admin streams a paid lesson without a licence",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "courses.spec.ts", title: "courses › an administrator can watch every lesson" }],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "free-materials",
    outcome: "A visitor downloads a free lesson's file through a signed path with its name and type, and follows its link materials",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-materials.spec.ts",
        title: "lesson materials › a visitor downloads the materials of a free lesson through a signed, expiring path",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "locked-materials",
    outcome: "A visitor and a customer without Complete see a paid lesson's materials listed without a download link",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-materials.spec.ts",
        title: "lesson materials › a visitor and a customer without Complete see a paid lesson's materials but cannot download them",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "paid-materials",
    outcome: "A Complete licence holder downloads a paid lesson's file",
    status: FLOW_STATUS.COVERED,
    tests: [PAID_MATERIALS],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "lesson-being-recorded",
    outcome: "A lesson without a video says that its recording is on its way and streams nothing",
    status: FLOW_STATUS.COVERED,
    tests: [PAID_MATERIALS, WRITE_LESSON],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "text-lesson",
    outcome:
      "A visitor reads a text lesson without a player, a recording notice or Coming soon, and its course is not listed as being recorded",
    status: FLOW_STATUS.COVERED,
    tests: [TEXT_LESSON],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "courses-in-workspace",
    outcome: "The workspace sidebar links to the courses and shows how many of the published lessons the customer has finished",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-access.spec.ts",
        title: "course access through a licence › the workspace sidebar links to the courses with the lessons the customer has finished",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "lesson-progress",
    outcome:
      "A signed-in learner marks a lesson complete and the lesson shows it at once, even after pointing at a workspace link before the header knew the session, and the lesson and the course still show it after a reload",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-progress.spec.ts",
        title:
          "lesson progress › a signed-in learner marks a lesson complete, and the lesson and its course show it as complete after a reload",
      },
      {
        spec: "course-progress.spec.ts",
        title:
          "lesson progress › a learner who points at Your account before the header knows the session sees the lesson marked complete at once, without a reload",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "lesson-progress-account-switch",
    outcome:
      "After a learner signs out and another signs in, no course or lesson page the browser opens shows the first learner's progress",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-progress.spec.ts",
        title: "lesson progress › after signing out and signing in as another learner, no course page shows the first learner's progress",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "lesson-resume",
    outcome: "The playback position is saved while a signed-in learner watches, and the lesson resumes there",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-progress.spec.ts",
        title: "lesson progress › the position where a signed-in learner pauses is saved, and the lesson resumes there",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "draft-hidden",
    outcome: "A draft course or lesson answers 404 to visitors and customers",
    status: FLOW_STATUS.COVERED,
    tests: [DRAFT_COURSE_HIDDEN, DRAFT_LESSON_HIDDEN],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "course-showcase",
    outcome:
      "The landing page's course block lists each published course with its first lessons by number and title, in full rows: open lessons link to their pages, locked ones say what unlocks them, and lessons coming soon say so and are not links",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-showcase.spec.ts",
        title: "the courses on the landing page › course showcase lists real courses with their open and locked lessons",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "course-showcase-rest",
    outcome:
      "A course with more lessons than the landing page's course block lists ends its tile with a link to the course that counts the rest",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-catalogue.spec.ts",
        title:
          "a course with more lessons than the landing page's course block lists ends its tile with a link to the course that counts the rest",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "lesson-views",
    outcome:
      "A visitor, a customer without Complete and a Complete learner each get the player, the sign-in, the Complete offer or the recording notice that every kind of lesson promises them",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "course-pages.spec.ts", title: "lesson pages for each viewer › a visitor sees what each kind of lesson offers" },
      {
        spec: "course-pages.spec.ts",
        title: "lesson pages for each viewer › a customer without Complete sees what each kind of lesson offers",
      },
      COMPLETE_LEARNER,
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "course-curriculum",
    outcome:
      "The course page shows the level, the outcomes and the prerequisites, and lists each chapter as an accordion whose lessons say who can watch them and whether they are coming soon",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-pages.spec.ts",
        title: "the course page › the course page lists each chapter as an accordion with each lesson's access and recording",
      },
      {
        spec: "course-pages.spec.ts",
        title:
          "the course page › the curriculum sets each lesson's icon, number and lock and each chapter's number on the centre and baseline of its title's first line",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "course-being-recorded",
    outcome:
      "A course whose lessons are all being recorded counts no free lesson, tags no lesson as a free preview and offers no licence for lessons nobody can watch yet",
    status: FLOW_STATUS.COVERED,
    tests: [IMPORT_COURSES],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "course-panel",
    outcome: "On a wide screen the course panel stays below the header with the same gap while the visitor scrolls",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-pages.spec.ts",
        title: "the course page › the unlock panel sticks below the header with the same gap at every scroll",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "lesson-seek",
    outcome: "A key moment or a transcript line moves the lesson's player to its time",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "course-pages.spec.ts", title: "the lesson page › key moments and transcript lines seek the player" }],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "lesson-contents",
    outcome:
      "The course contents sit beside the lesson on a wide screen, where the learner can hide and show them, and open in a sheet on a phone that closes on the next lesson",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "course-pages.spec.ts", title: "the lesson page › on a phone the course contents open in a sheet" },
      {
        spec: "course-pages.spec.ts",
        title: "the lesson page › on a wide screen the course contents sit beside the lesson and can be hidden",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "courses-localized",
    outcome: "The course page, its lessons and the landing page's course block read in the visitor's language",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "course-pages.spec.ts", title: "the course and its lessons read in Polish" }],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "signed-media",
    outcome: "A video stream or lesson download without a valid signature is refused",
    status: FLOW_STATUS.COVERED,
    tests: [
      CUSTOMER_KEPT_OUT,
      UPLOAD_VIDEO,
      {
        spec: "course-materials.spec.ts",
        title: "lesson materials › a visitor downloads the materials of a free lesson through a signed, expiring path",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "expired-signed-path",
    outcome: "A signed video or download path past its expiry is refused",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "course-materials.spec.ts",
        title:
          "signed media paths › a video stream or download path signed for an expiry that has passed is refused, while the same files signed now are served",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.COURSES,
    id: "overview-continue-learning",
    outcome:
      "The overview shows the course opened last with its progress and the next unfinished lesson, and Resume opens that lesson; with nothing started it points to the courses",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-overview.spec.ts",
        title:
          "workspace overview › a licence holder sees the licence, the next command, the latest order and resumes the course they opened last",
      },
      {
        spec: "workspace-overview.spec.ts",
        title: "workspace overview › an account without a licence sees empty states that lead to the pricing and the courses",
      },
      {
        spec: "workspace-overview.spec.ts",
        title:
          "workspace overview › a browser whose clock is a day ahead hydrates how long ago the course was opened as the server printed it",
      },
    ],
  },
] as const satisfies readonly E2e["flow"][]
