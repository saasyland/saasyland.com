import { Img, staticFile } from "remotion"

import { AUTHOR_PHOTO } from "../../lib/course-tour"

export function Camera() {
  return (
    <div className="absolute right-3 bottom-11.5 h-23 w-30.5 overflow-hidden rounded-card border border-hairline-lit">
      <Img className="absolute -top-3 -left-51.25 w-100 max-w-none" src={staticFile(AUTHOR_PHOTO)} />
    </div>
  )
}
