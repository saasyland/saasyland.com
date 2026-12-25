import type { JSX } from "react"

import type { JsxEditorProps } from "@mdxeditor/editor"

export const PostBodyEditorJsx = ({ mdastNode }: JsxEditorProps): JSX.Element => {
  const attributes = mdastNode.attributes.flatMap((attribute) => {
    if (attribute.type === "mdxJsxAttribute") {
      return [typeof attribute.value === "string" ? `${attribute.name}="${attribute.value}"` : attribute.name]
    }

    return []
  })

  return (
    <code className="rounded-sm border border-border bg-muted px-1 font-mono text-spec text-muted-foreground">
      {[mdastNode.name, ...attributes].filter(Boolean).join(" ")}
    </code>
  )
}
