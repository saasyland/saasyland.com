import { BLOG } from "~/src/modules/_core/constants/blog"

const PHOTO_EXTENSION = ".webp"

export const authorPhotoFiles = (image: string) => [
  ...BLOG.AUTHOR_IMAGE.COPY_WIDTHS.map((width) => ({
    path: image.replace(PHOTO_EXTENSION, `-${width}${PHOTO_EXTENSION}`),
    width,
  })),
  { path: image, width: BLOG.AUTHOR_IMAGE.SIZE },
]

export const authorPhotoSrcSet = (image: string): string =>
  authorPhotoFiles(image)
    .map(({ path, width }) => `${path} ${width}w`)
    .join(", ")
