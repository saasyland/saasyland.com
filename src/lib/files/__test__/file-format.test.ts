import { describe, expect, it } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"

import { fileExtension, fileFormats, formatOfFile, formatOfType } from "~/src/lib/files/file-format"

const PDF = { contentType: HTTP.CONTENT_TYPE.PDF, extension: "pdf" }
const WEBP = { contentType: HTTP.CONTENT_TYPE.WEBP, extension: "webp" }

const FORMATS = fileFormats({ pdf: HTTP.CONTENT_TYPE.PDF, webp: HTTP.CONTENT_TYPE.WEBP })

describe("file formats", () => {
  it("pairs every extension with its content type", () => {
    expect(FORMATS).toStrictEqual([PDF, WEBP])
  })

  it.each([
    { extension: "pdf", name: "Slides.PDF" },
    { extension: "exe", name: "archive.zip.exe" },
    { extension: "webp", name: "covers/course/cover.webp" },
  ])("reads the extension of $name in lower case", ({ extension, name }) => {
    expect(fileExtension(name)).toBe(extension)
  })

  it("finds a format by the name of a file and by its content type", () => {
    expect(formatOfFile({ formats: FORMATS, name: "Slides.PDF" })).toStrictEqual(PDF)
    expect(formatOfType({ contentType: HTTP.CONTENT_TYPE.WEBP, formats: FORMATS })).toStrictEqual(WEBP)
  })

  it("finds nothing for a file or a content type that is not listed", () => {
    expect(formatOfFile({ formats: FORMATS, name: "constructor" })).toBeUndefined()
    expect(formatOfType({ contentType: HTTP.CONTENT_TYPE.PNG, formats: FORMATS })).toBeUndefined()
  })
})
