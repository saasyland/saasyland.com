import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { COURSE } from "~/src/modules/course/course.constants"
import type { course } from "~/src/modules/course/course.schema"

import { fileFormats } from "~/src/lib/files/file-format"

export const COURSE_COVER_FORMATS = fileFormats(COURSE.COVER.STORED_TYPES)

type CoverWidth = (typeof COURSE.COVER.WIDTHS)[number]

export const coverObjectKey = ({
  courseId,
  coverId,
  extension,
}: {
  readonly courseId: (typeof course.$inferSelect)["id"]
  readonly coverId: string
  readonly extension: string
}): string => `${STATIC_FILES.DIRECTORY.COURSE_COVERS}/${courseId}/${coverId}.${extension}`

export const coverVariantKey = ({ cover, width }: { readonly cover: string; readonly width: CoverWidth }): string => {
  if (width === COURSE.COVER.SIZE.width) {
    return cover
  }

  const separator = cover.lastIndexOf(".")

  return `${cover.slice(0, separator)}-${width}${cover.slice(separator)}`
}

export const coverObjectKeys = (cover: string): string[] => COURSE.COVER.WIDTHS.map((width) => coverVariantKey({ cover, width }))

const coverPath = (key: string): string => `${STATIC_FILES.PATH_PREFIX.MEDIA}/${key}`

export const courseCoverImage = (cover: string) => ({
  src: coverPath(cover),
  srcSet: COURSE.COVER.WIDTHS.map((width) => `${coverPath(coverVariantKey({ cover, width }))} ${width}w`).join(", "),
})

export const COVER_SIZES = COURSE.COVER.WIDTHS.map((width) => ({
  height: Math.round((width * COURSE.COVER.SIZE.height) / COURSE.COVER.SIZE.width),
  width,
}))

const imageField = (width: CoverWidth): string => `${COURSE.COVER.FIELD_PREFIX}${width}`

export const coverFormData = ({
  courseId,
  variants,
}: {
  readonly courseId: (typeof course.$inferSelect)["id"]
  readonly variants: readonly {
    readonly image: Blob
    readonly width: CoverWidth
  }[]
}) => {
  const form = new FormData()
  form.set(COURSE.ID_FIELD, courseId)
  for (const { image, width } of variants) {
    form.set(imageField(width), image)
  }

  return form
}

export const coverEntries = (form: FormData) => ({
  courseId: form.get(COURSE.ID_FIELD),
  variants: COURSE.COVER.WIDTHS.map((width) => ({ image: form.get(imageField(width)), width })),
})
