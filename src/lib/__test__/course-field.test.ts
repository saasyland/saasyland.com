import { describe, expect, it } from "vite-plus/test"

import { courseFieldDescribedBy } from "~/src/lib/course-field"

describe("courseFieldDescribedBy", () => {
  it("points a course field at its language, source text and error", () => {
    expect(courseFieldDescribedBy("course-title")).toBe("course-title-language course-title-source course-title-error")
  })
})
