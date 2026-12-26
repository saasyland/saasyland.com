import { describe, expect, it } from "vite-plus/test"

import { localizedFieldDescribedBy } from "~/src/lib/forms/localized-field"

describe("localizedFieldDescribedBy", () => {
  it("points a localized field at its language, source text and error", () => {
    expect(localizedFieldDescribedBy("course-title")).toBe("course-title-hint course-title-language course-title-source course-title-error")
  })
})
