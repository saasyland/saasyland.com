import type { JSX } from "react"

import { BlockTypeSelect, BoldItalicUnderlineToggles, CreateLink, DiffSourceToggleWrapper, ListsToggle, UndoRedo } from "@mdxeditor/editor"

export const PostBodyEditorToolbar = (): JSX.Element => (
  <DiffSourceToggleWrapper>
    <UndoRedo />
    <BoldItalicUnderlineToggles options={["Bold", "Italic"]} />
    <BlockTypeSelect />
    <ListsToggle options={["bullet", "number"]} />
    <CreateLink />
  </DiffSourceToggleWrapper>
)
