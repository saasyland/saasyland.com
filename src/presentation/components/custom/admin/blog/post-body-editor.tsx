import type { ComponentProps, JSX } from "react"

import {
  CodeMirrorEditor,
  MDXEditor,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  headingsPlugin,
  jsxPlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  quotePlugin,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
} from "@mdxeditor/editor"
import "@mdxeditor/editor/style.css"
import { useTranslations } from "use-intl/react"

import { POST_CODE_LANGUAGES } from "~/src/data/blog"

import { PostBodyEditorJsx } from "~/src/presentation/components/custom/admin/blog/post-body-editor-jsx"
import { PostBodyEditorToolbar } from "~/src/presentation/components/custom/admin/blog/post-body-editor-toolbar"

import "~/src/presentation/styles/post-body-editor.css"

const CODE_BLOCK_LANGUAGES = { "": "text", ...Object.fromEntries(POST_CODE_LANGUAGES.map((language) => [language, language])) }

const EDITOR_PLUGINS = [
  headingsPlugin(),
  listsPlugin(),
  quotePlugin(),
  linkPlugin(),
  linkDialogPlugin(),
  tablePlugin(),
  thematicBreakPlugin(),
  codeBlockPlugin({ codeBlockEditorDescriptors: [{ Editor: CodeMirrorEditor, match: () => true, priority: 0 }] }),
  codeMirrorPlugin({ autoLoadLanguageSupport: false, codeBlockLanguages: CODE_BLOCK_LANGUAGES }),
  jsxPlugin({ jsxComponentDescriptors: [{ Editor: PostBodyEditorJsx, hasChildren: false, kind: "flow", name: "*", props: [] }] }),
  markdownShortcutPlugin(),
  toolbarPlugin({ toolbarContents: PostBodyEditorToolbar }),
]

const EDITOR_MESSAGES = new Set([
  "codeBlock.inlineLanguage",
  "codeBlock.selectLanguage",
  "codeblock.delete",
  "contentArea.editableMarkdown",
  "createLink.cancelTooltip",
  "createLink.saveTooltip",
  "createLink.text",
  "createLink.textTooltip",
  "createLink.title",
  "createLink.titleTooltip",
  "createLink.url",
  "createLink.urlPlaceholder",
  "dialogControls.cancel",
  "dialogControls.save",
  "linkPreview.copied",
  "linkPreview.copyToClipboard",
  "linkPreview.edit",
  "linkPreview.remove",
  "table.alignCenter",
  "table.alignLeft",
  "table.alignRight",
  "table.columnMenu",
  "table.deleteColumn",
  "table.deleteRow",
  "table.deleteTable",
  "table.insertColumnLeft",
  "table.insertColumnRight",
  "table.insertRowAbove",
  "table.insertRowBelow",
  "table.rowMenu",
  "table.textAlignment",
  "toolbar.blockTypeSelect.placeholder",
  "toolbar.blockTypeSelect.selectBlockTypeTooltip",
  "toolbar.blockTypes.heading",
  "toolbar.blockTypes.paragraph",
  "toolbar.blockTypes.quote",
  "toolbar.bold",
  "toolbar.bulletedList",
  "toolbar.diffMode",
  "toolbar.italic",
  "toolbar.link",
  "toolbar.numberedList",
  "toolbar.redo",
  "toolbar.removeBold",
  "toolbar.removeItalic",
  "toolbar.richText",
  "toolbar.source",
  "toolbar.toggleGroup",
  "toolbar.undo",
])

export interface PostBodyEditorProps extends Readonly<Omit<ComponentProps<"fieldset">, "children" | "className" | "onChange">> {
  readonly diffMarkdown: string
  readonly markdown: string
  readonly onChange: (markdown: string) => void
  readonly onNormalize: (markdown: string) => void
}

export const PostBodyEditor = ({ diffMarkdown, markdown, onChange, onNormalize, ...props }: PostBodyEditorProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.markdown")

  return (
    <fieldset className="post-body-editor min-w-0 overflow-hidden rounded-md border border-input" {...props}>
      <MDXEditor
        contentEditableClassName="post-body-editor-content px-4 py-3"
        markdown={markdown}
        onChange={(value, isNormalization) => {
          if (isNormalization) {
            onNormalize(value)

            return
          }

          onChange(value)
        }}
        plugins={[...EDITOR_PLUGINS, diffSourcePlugin({ diffMarkdown })]}
        translation={(key, defaultValue, interpolations) => (EDITOR_MESSAGES.has(key) ? t(key, interpolations) : defaultValue)}
      />
    </fieldset>
  )
}
