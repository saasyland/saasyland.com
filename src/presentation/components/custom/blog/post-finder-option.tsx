import type { ComponentProps, JSX } from "react"

import { ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { POST_FINDER_CLASSES } from "~/src/presentation/components/custom/blog/post-finder-styles"

export const PostFinderOption = (props: Omit<ComponentProps<typeof ToggleGroupItem>, "className">): JSX.Element => (
  <ToggleGroupItem className={POST_FINDER_CLASSES.OPTION} {...props} />
)
