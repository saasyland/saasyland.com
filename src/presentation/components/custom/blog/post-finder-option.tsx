import type { ComponentProps, JSX } from "react"

import { POST_FINDER_CLASSES } from "~/src/presentation/theme/post-finder"

import { ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

export const PostFinderOption = (props: Omit<ComponentProps<typeof ToggleGroupItem>, "className">): JSX.Element => (
  <ToggleGroupItem className={POST_FINDER_CLASSES.OPTION} {...props} />
)
