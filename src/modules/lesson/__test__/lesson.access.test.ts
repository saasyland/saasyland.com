import { describe, expect, it } from "vite-plus/test"

import { type Viewer, hasLessonAccess, mustConfirmEmail } from "~/src/modules/lesson/lesson.access"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"

const ACCOUNT: Viewer = { emailVerified: true, isStaff: false, ownsCourses: false, userId: "learner" }
const ENTITLED: Viewer = { ...ACCOUNT, ownsCourses: true }
const UNCONFIRMED: Viewer = { ...ENTITLED, emailVerified: false }
const STAFF: Viewer = { ...ACCOUNT, isStaff: true }

describe("hasLessonAccess", () => {
  it.each([
    { access: LESSON_ACCESS.PREVIEW, expected: [true, true, true, true] },
    { access: LESSON_ACCESS.ACCOUNT, expected: [false, true, true, true] },
    { access: LESSON_ACCESS.PAID, expected: [false, false, true, true] },
  ])("grants a $access lesson to guest, account, course access and staff as $expected", ({ access, expected }) => {
    expect([undefined, ACCOUNT, ENTITLED, STAFF].map((viewer) => hasLessonAccess({ access, viewer }))).toStrictEqual(expected)
  })

  it("keeps a paid lesson closed for course access whose email address is not confirmed", () => {
    expect(hasLessonAccess({ access: LESSON_ACCESS.PAID, viewer: UNCONFIRMED })).toBe(false)
  })
})

describe("mustConfirmEmail", () => {
  it("asks only a viewer with course access and an unconfirmed address", () => {
    expect(
      [undefined, ACCOUNT, { ...ACCOUNT, emailVerified: false }, ENTITLED, UNCONFIRMED].map((viewer) => mustConfirmEmail(viewer)),
    ).toStrictEqual([false, false, false, false, true])
  })
})
