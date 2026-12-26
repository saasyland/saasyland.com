import { COURSE_COVERS_DIRECTORY, MEDIA_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"
import {
  COURSE_COVER_FIELD_PREFIX,
  COURSE_COVER_SIZE,
  COURSE_COVER_STORED_TYPES,
  COURSE_COVER_WIDTHS,
  COURSE_ID_FIELD,
} from "~/src/modules/course/course.constants"

import { fileFormats } from "~/src/lib/files/file-format"

export const COURSE_COVER_FORMATS = fileFormats(COURSE_COVER_STORED_TYPES)

type CoverWidth = (typeof COURSE_COVER_WIDTHS)[number]

interface CoverVariant {
  readonly image: Blob
  readonly width: CoverWidth
}

interface CoverKeyParts {
  readonly courseId: string
  readonly coverId: string
  readonly extension: string
}

export const coverObjectKey = ({ courseId, coverId, extension }: CoverKeyParts): string =>
  `${COURSE_COVERS_DIRECTORY}/${courseId}/${coverId}.${extension}`

export const coverVariantKey = ({ cover, width }: { readonly cover: string; readonly width: CoverWidth }): string => {
  if (width === COURSE_COVER_SIZE.width) {
    return cover
  }

  const separator = cover.lastIndexOf(".")

  return `${cover.slice(0, separator)}-${width}${cover.slice(separator)}`
}

export const coverObjectKeys = (cover: string): string[] => COURSE_COVER_WIDTHS.map((width) => coverVariantKey({ cover, width }))

const coverPath = (key: string): string => `${MEDIA_PATH_PREFIX}/${key}`

interface CoverImage {
  readonly src: string
  readonly srcSet: string
}

export const courseCoverImage = (cover: string): CoverImage => ({
  src: coverPath(cover),
  srcSet: COURSE_COVER_WIDTHS.map((width) => `${coverPath(coverVariantKey({ cover, width }))} ${width}w`).join(", "),
})

export const COVER_SIZES = COURSE_COVER_WIDTHS.map((width) => ({
  height: Math.round((width * COURSE_COVER_SIZE.height) / COURSE_COVER_SIZE.width),
  width,
}))

const imageField = (width: CoverWidth): string => `${COURSE_COVER_FIELD_PREFIX}${width}`

export const coverFormData = ({ courseId, variants }: { readonly courseId: string; readonly variants: readonly CoverVariant[] }) => {
  const form = new FormData()
  form.set(COURSE_ID_FIELD, courseId)
  for (const { image, width } of variants) {
    form.set(imageField(width), image)
  }

  return form
}

export const coverEntries = (form: FormData) => ({
  courseId: form.get(COURSE_ID_FIELD),
  variants: COURSE_COVER_WIDTHS.map((width) => ({ image: form.get(imageField(width)), width })),
})
