import type userEvent from "@testing-library/user-event"

export const fill = async ({
  field,
  text,
  user,
}: {
  readonly field: Element
  readonly text: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await user.click(field)
  await user.paste(text)
}
