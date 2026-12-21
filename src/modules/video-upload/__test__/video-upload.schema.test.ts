import { describe, expect, it } from "vite-plus/test"

import { foreignKeysOf, relationsOf } from "~/src/platform/testing/lib/database-schema"

import { lesson } from "~/src/modules/lesson/lesson.schema"
import { videoUpload, videoUploadRelations } from "~/src/modules/video-upload/video-upload.schema"

describe("video upload schema", () => {
  it("belongs to its lesson and goes with it", () => {
    expect(foreignKeysOf(videoUpload)).toStrictEqual([
      { columns: ["lesson_id"], onDelete: "cascade", parent: "lesson", parentColumns: ["id"] },
    ])
    expect(relationsOf({ schema: { lesson, videoUpload, videoUploadRelations }, table: "videoUpload" })).toStrictEqual(["lesson"])
  })
})
