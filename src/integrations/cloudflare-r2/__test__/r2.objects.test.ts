import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { deleteObject, downloadObject, listObjects, uploadObject } from "~/src/integrations/cloudflare-r2/r2.objects"
import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { stubProgram } from "~/src/lib/testing/lib/scripted-executable"

const BUCKET = "media"
const KEY = "covers/course/cover.webp"
const PREFIX = "covers/course/"
const FAILING = { status: PROGRAMS.EXIT_CODE.FAILURE }
const LISTED = [{ etag: "e7e0c413b065cf177dbcf4e032ac82ee", key: KEY, size: 12_798 }]

describe(downloadObject, () => {
  it("writes the object cf prints into the file, and names the object when cf fails", async () => {
    const file = join(createContentDirectory({}), "recording.mov")
    const object = { bucket: BUCKET, environment: ENVIRONMENT.NAME.DEVELOPMENT, key: "uploads/recording.mov" }
    const vp = stubProgram({ answer: { stdout: "recording" }, variable: PROGRAMS.VARIABLE.VP })

    await downloadObject({ ...object, file })

    expect(readFileSync(file, "utf8")).toBe("recording")
    expect(vp.calls()).toStrictEqual([["exec", "cf", "r2", "objects", "get", object.key, "--bucket-name", BUCKET, "--local"]])

    stubProgram({ answer: FAILING, variable: PROGRAMS.VARIABLE.VP })

    await expect(downloadObject({ ...object, file })).rejects.toThrow(`cf r2 objects get ${object.key} failed in development`)
  })
})

describe(uploadObject, () => {
  it("puts the file under its key with its content type, and names the object when the upload fails", async () => {
    const object = {
      bucket: BUCKET,
      environment: ENVIRONMENT.NAME.TEST,
      file: "/covers/cover.webp",
      key: KEY,
      type: HTTP.CONTENT_TYPE.WEBP,
    }
    const vp = stubProgram({ variable: PROGRAMS.VARIABLE.VP })

    await uploadObject(object)

    expect(vp.calls()).toStrictEqual([
      [
        "exec",
        "cf",
        "r2",
        "objects",
        "put",
        KEY,
        "--bucket-name",
        BUCKET,
        "--file",
        object.file,
        "--content-type",
        HTTP.CONTENT_TYPE.WEBP,
        ...WORKERS.LOCAL_STATE_ARGUMENTS[ENVIRONMENT.NAME.TEST],
      ],
    ])

    stubProgram({ answer: FAILING, variable: PROGRAMS.VARIABLE.VP })

    await expect(uploadObject(object)).rejects.toThrow(`cf r2 objects put ${KEY} failed in test`)
  })
})

describe(deleteObject, () => {
  it("deletes the object without asking", async () => {
    const vp = stubProgram({ variable: PROGRAMS.VARIABLE.VP })

    await deleteObject({ bucket: BUCKET, environment: ENVIRONMENT.NAME.PREVIEW, key: KEY })

    expect(vp.calls()).toStrictEqual([["exec", "cf", "r2", "objects", "delete", KEY, "--bucket-name", BUCKET, "--force"]])
  })
})

describe(listObjects, () => {
  it("reads the key, etag and size of each object under the prefix, and names the command when cf fails", async () => {
    const printed = LISTED.map((object) => ({ ...object, http_metadata: {} }))
    const vp = stubProgram({ answer: { stdout: printed }, variable: PROGRAMS.VARIABLE.VP })
    const bucket = { bucket: BUCKET, environment: ENVIRONMENT.NAME.DEVELOPMENT, prefix: PREFIX }

    await expect(listObjects(bucket)).resolves.toStrictEqual(LISTED)
    expect(vp.calls()).toStrictEqual([["exec", "cf", "r2", "objects", "list", "--bucket-name", BUCKET, "--prefix", PREFIX, "--local"]])

    stubProgram({ answer: FAILING, variable: PROGRAMS.VARIABLE.VP })

    await expect(listObjects(bucket)).rejects.toThrow("cf r2 objects list failed in development")
  })
})
