import { AUTHOR_IMAGE_COPY_WIDTHS, AUTHOR_IMAGE_SIZE } from "~/src/data/blog"

const PHOTO_EXTENSION = ".webp"

export const authorPhotoFiles = (image: string) => [
  ...AUTHOR_IMAGE_COPY_WIDTHS.map((width) => ({
    path: image.replace(PHOTO_EXTENSION, `-${String(width)}${PHOTO_EXTENSION}`),
    width,
  })),
  { path: image, width: AUTHOR_IMAGE_SIZE },
]

export const authorPhotoSrcSet = (image: string): string =>
  authorPhotoFiles(image)
    .map(({ path, width }) => `${path} ${String(width)}w`)
    .join(", ")
