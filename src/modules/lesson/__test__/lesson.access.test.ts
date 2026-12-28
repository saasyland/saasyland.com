import { describe, expect, it } from "vite-plus/test"

import { hasLessonAccess, mustConfirmEmail } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

const ACCOUNT: Lesson["viewer"] = { emailVerified: true, isStaff: false, ownsCourses: false, userId: "learner" }
const ENTITLED: Lesson["viewer"] = { ...ACCOUNT, ownsCourses: true }
const UNCONFIRMED: Lesson["viewer"] = { ...ENTITLED, emailVerified: false }
const STAFF: Lesson["viewer"] = { ...ACCOUNT, isStaff: true }

describe(hasLessonAccess, () => {
  it.each([
    { access: LESSON.ACCESS.PREVIEW, expected: [true, true, true, true] },
    { access: LESSON.ACCESS.ACCOUNT, expected: [false, true, true, true] },
    { access: LESSON.ACCESS.PAID, expected: [false, false, true, true] },
  ])("grants a $access lesson to guest, account, course access and staff as $expected", ({ access, expected }) => {
    expect([undefined, ACCOUNT, ENTITLED, STAFF].map((viewer) => hasLessonAccess({ access, viewer }))).toStrictEqual(expected)
  })

  it("keeps a paid lesson closed for course access whose email address is not confirmed", () => {
    expect(hasLessonAccess({ access: LESSON.ACCESS.PAID, viewer: UNCONFIRMED })).toBe(false)
  })
})

describe(mustConfirmEmail, () => {
  it("asks only a viewer with course access and an unconfirmed address", () => {
    expect(
      [undefined, ACCOUNT, { ...ACCOUNT, emailVerified: false }, ENTITLED, UNCONFIRMED].map((viewer) => mustConfirmEmail(viewer)),
    ).toStrictEqual([false, false, false, false, true])
  })
})
