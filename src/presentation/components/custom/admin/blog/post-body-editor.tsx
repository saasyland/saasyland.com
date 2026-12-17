import type { JSX } from "react"

import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  CodeMirrorEditor,
  CreateLink,
  DiffSourceToggleWrapper,
  type JsxComponentDescriptor,
  type JsxEditorProps,
  ListsToggle,
  MDXEditor,
  UndoRedo,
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

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import "~/src/presentation/styles/post-body-editor.css"

const POST_CODE_LANGUAGES = {
  "": "text",
  http: "http",
  js: "js",
  json: "json",
  jsonc: "jsonc",
  markdown: "markdown",
  md: "md",
  sh: "sh",
  sql: "sql",
  text: "text",
  ts: "ts",
  tsx: "tsx",
  yaml: "yaml",
} as const

const EDITOR_MESSAGES = [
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
] as const

type EditorMessage = (typeof EDITOR_MESSAGES)[number]

const isEditorMessage = (key: string): key is EditorMessage => EDITOR_MESSAGES.some((message) => message === key)

const JsxComponent = ({ mdastNode }: JsxEditorProps): JSX.Element => {
  const attributes = mdastNode.attributes.flatMap((attribute) => {
    if (attribute.type !== "mdxJsxAttribute") {
      return []
    }

    return [typeof attribute.value === "string" ? `${attribute.name}="${attribute.value}"` : attribute.name]
  })

  return (
    <code className="rounded-sm border border-border bg-muted px-1 font-mono text-spec text-muted-foreground">
      {[mdastNode.name, ...attributes].filter((part) => part !== null).join(" ")}
    </code>
  )
}

const JSX_DESCRIPTORS: JsxComponentDescriptor[] = [{ Editor: JsxComponent, hasChildren: false, kind: "flow", name: "*", props: [] }]

const Toolbar = (): JSX.Element => (
  <DiffSourceToggleWrapper>
    <UndoRedo />
    <BoldItalicUnderlineToggles options={["Bold", "Italic"]} />
    <BlockTypeSelect />
    <ListsToggle options={["bullet", "number"]} />
    <CreateLink />
  </DiffSourceToggleWrapper>
)

export interface PostBodyEditorProps {
  readonly diffMarkdown: string
  readonly label: string
  readonly lang: SupportedLocale
  readonly markdown: string
  readonly onChange: (markdown: string) => void
  readonly onNormalize: (markdown: string) => void
}

export const PostBodyEditor = ({ diffMarkdown, label, lang, markdown, onChange, onNormalize }: PostBodyEditorProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.markdown")

  return (
    <fieldset aria-label={label} className="post-body-editor min-w-0 overflow-hidden rounded-md border border-input" lang={lang}>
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
        plugins={[
          headingsPlugin(),
          listsPlugin(),
          quotePlugin(),
          linkPlugin(),
          linkDialogPlugin(),
          tablePlugin(),
          thematicBreakPlugin(),
          codeBlockPlugin({ codeBlockEditorDescriptors: [{ Editor: CodeMirrorEditor, match: () => true, priority: 0 }] }),
          codeMirrorPlugin({ autoLoadLanguageSupport: false, codeBlockLanguages: POST_CODE_LANGUAGES }),
          jsxPlugin({ jsxComponentDescriptors: JSX_DESCRIPTORS }),
          markdownShortcutPlugin(),
          diffSourcePlugin({ diffMarkdown }),
          toolbarPlugin({ toolbarContents: Toolbar }),
        ]}
        translation={(key, defaultValue, interpolations) => (isEditorMessage(key) ? t(key, interpolations) : defaultValue)}
      />
    </fieldset>
  )
}
