import type { ComponentProps, JSX } from "react"

const TASK_LIST_ITEM = "task-list-item"

export const MdxListItem = ({ children, ...props }: ComponentProps<"li">): JSX.Element => {
  if (props.className === TASK_LIST_ITEM) {
    return (
      <li {...props}>
        <label>{children}</label>
      </li>
    )
  }

  return <li {...props}>{children}</li>
}
