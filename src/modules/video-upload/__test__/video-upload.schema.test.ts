import { describe, expect, it } from "vite-plus/test"

import { lesson } from "~/src/modules/lesson/lesson.schema"
import { videoUpload, videoUploadRelations } from "~/src/modules/video-upload/video-upload.schema"

import { foreignKeysOf, relationsOf } from "~/src/lib/testing/lib/database-schema"

describe("video upload schema", () => {
  it("belongs to its lesson and goes with it", () => {
    expect(foreignKeysOf(videoUpload)).toStrictEqual([
      { columns: ["lesson_id"], onDelete: "cascade", parent: "lesson", parentColumns: ["id"] },
    ])
    expect(relationsOf({ schema: { lesson, videoUpload, videoUploadRelations }, table: "videoUpload" })).toStrictEqual(["lesson"])
  })
})
