import { type ComponentProps, type JSX, StrictMode, createRef, useLayoutEffect, useState } from "react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"

import { useForm } from "@tanstack/react-form"
import { act, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { Input } from "~/src/presentation/components/shadcn/input"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

const TYPED = "ada@gmial.com"

const NOTE = "Asked by email within the refund window"

const INVALID_EMAIL = "Enter a valid email address"

interface ValueChange {
  readonly onValueChange: (value: string) => void
}

const EmailField = ({ onValueChange, ...props }: Omit<ComponentProps<typeof Input>, "onChange" | "value"> & ValueChange): JSX.Element => {
  const [value, setValue] = useState("")

  return (
    <Input
      aria-label="Email"
      {...props}
      onChange={(event) => {
        setValue(event.target.value)
        onValueChange(event.target.value)
      }}
      value={value}
    />
  )
}

const UncontrolledEmailField = ({ onValueChange, ...props }: Omit<ComponentProps<typeof Input>, "onChange"> & ValueChange): JSX.Element => (
  <Input
    aria-label="Email"
    {...props}
    onChange={(event) => {
      onValueChange(event.target.value)
    }}
  />
)

const NoteField = ({ onValueChange, ...props }: Omit<ComponentProps<typeof Textarea>, "onChange" | "value"> & ValueChange): JSX.Element => {
  const [value, setValue] = useState("")

  return (
    <Textarea
      aria-label="Note"
      {...props}
      onChange={(event) => {
        setValue(event.target.value)
        onValueChange(event.target.value)
      }}
      value={value}
    />
  )
}

const CommittedValue = ({ onCommit }: { readonly onCommit: (value: string) => void }): undefined => {
  useLayoutEffect(() => {
    onCommit(screen.getByRole<HTMLInputElement>("textbox", { name: "Email" }).value)
  }, [onCommit])
}

const TypistAfterHydration = ({ text }: { readonly text: string }): undefined => {
  useLayoutEffect(() => {
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Email" })
    for (const key of text) {
      Reflect.set(HTMLInputElement.prototype, "value", `${field.value}${key}`, field)
      field.dispatchEvent(new Event("input", { bubbles: true }))
    }
  }, [text])
}

const EmailForm = ({
  onCommit,
  typedAfterHydration = "",
}: {
  readonly onCommit: (value: string) => void
  readonly typedAfterHydration?: string
}): JSX.Element => {
  const form = useForm({
    defaultValues: { email: "" },
    listeners: { onBlur: validateOnBlur },
    validators: { onChange: zod.object({ email: zod.email(INVALID_EMAIL) }) },
  })

  return (
    <form.Field name="email">
      {(field) => (
        <>
          <Input
            aria-label="Email"
            onBlur={field.handleBlur}
            onChange={(event) => {
              field.handleChange(event.target.value)
            }}
            value={field.state.value}
          />
          <CommittedValue onCommit={onCommit} />
          <TypistAfterHydration text={typedAfterHydration} />
          <output aria-label="Form value">{field.state.value}</output>
          {isFieldInvalid(field) && <p role="alert">{INVALID_EMAIL}</p>}
        </>
      )}
    </form.Field>
  )
}

const handlers = () => ({ onBlur: vi.fn<() => void>(), onValueChange: vi.fn<(value: string) => void>() })

const prerender = (element: JSX.Element): HTMLDivElement => {
  const container = document.createElement("div")
  document.body.replaceChildren(container)
  container.innerHTML = renderToString(element)

  return container
}

const hydrate = ({ container, element }: { readonly container: HTMLDivElement; readonly element: JSX.Element }): void => {
  act(() => {
    hydrateRoot(container, element)
  })
}

afterEach(() => {
  document.body.replaceChildren()
})

it("keeps an email typed before the page hydrated, reports it as a change and gives the field the blur it missed", () => {
  const before = handlers()
  const forwardedRef = createRef<HTMLInputElement>()
  const container = prerender(<EmailField {...before} />)
  const field = screen.getByRole("textbox", { name: "Email" })
  Reflect.set(field, "value", TYPED)

  hydrate({ container, element: <EmailField {...before} ref={forwardedRef} /> })

  expect(field).toHaveValue(TYPED)
  expect(before.onValueChange).toHaveBeenCalledExactlyOnceWith(TYPED)
  expect(before.onBlur).toHaveBeenCalledOnce()
  expect(forwardedRef.current).toBe(field)
})

it("reports an email typed before the page hydrated once, even when React attaches an uncontrolled field twice", () => {
  const before = handlers()
  const container = prerender(<Input aria-label="Email" />)
  Reflect.set(screen.getByRole("textbox", { name: "Email" }), "value", TYPED)

  hydrate({
    container,
    element: (
      <StrictMode>
        <UncontrolledEmailField {...before} />
      </StrictMode>
    ),
  })

  expect(before.onValueChange).toHaveBeenCalledExactlyOnceWith(TYPED)
  expect(before.onBlur).toHaveBeenCalledOnce()
})

it("leaves the blur to an email field the visitor is still typing in", () => {
  const before = handlers()
  const container = prerender(<EmailField {...before} />)
  const field = screen.getByRole("textbox", { name: "Email" })
  field.focus()
  Reflect.set(field, "value", TYPED)

  hydrate({ container, element: <EmailField {...before} /> })

  expect(field).toHaveValue(TYPED)
  expect(field).toHaveFocus()
  expect(before.onValueChange).toHaveBeenCalledExactlyOnceWith(TYPED)
  expect(before.onBlur).not.toHaveBeenCalled()
})

it("keeps a note typed before the page hydrated", () => {
  const before = handlers()
  const container = prerender(<NoteField {...before} />)
  const field = screen.getByRole("textbox", { name: "Note" })
  Reflect.set(field, "value", NOTE)

  hydrate({ container, element: <NoteField {...before} /> })

  expect(field).toHaveValue(NOTE)
  expect(before.onValueChange).toHaveBeenCalledExactlyOnceWith(NOTE)
})

it("reports nothing for a field nobody typed in before the page hydrated", () => {
  const before = handlers()
  const container = prerender(<EmailField {...before} />)

  hydrate({ container, element: <EmailField {...before} /> })

  expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("")
  expect(before.onValueChange).not.toHaveBeenCalled()
  expect(before.onBlur).not.toHaveBeenCalled()
})

it("puts an email typed before the page hydrated into the form's state and validates the field the visitor left", () => {
  const committed = vi.fn<(value: string) => void>()
  const container = prerender(<EmailForm onCommit={committed} />)
  const field = screen.getByRole("textbox", { name: "Email" })
  Reflect.set(field, "value", "ada")

  hydrate({ container, element: <EmailForm onCommit={committed} /> })

  expect(field).toHaveValue("ada")
  expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent("ada")
  expect(screen.getByRole("alert")).toHaveTextContent(INVALID_EMAIL)
})

it("leaves an email typed before the page hydrated in the field while React commits, so a key pressed before the form takes it adds to it", () => {
  const committed = vi.fn<(value: string) => void>()
  const container = prerender(<EmailForm onCommit={committed} />)
  Reflect.set(screen.getByRole("textbox", { name: "Email" }), "value", "ad")

  hydrate({ container, element: <EmailForm onCommit={committed} /> })

  expect(committed).toHaveBeenNthCalledWith(1, "ad")
  expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent("ad")
})

it("keeps every key pressed after React hydrated the field and before the form subscribed to its state, and gives the form the whole text", () => {
  const committed = vi.fn<(value: string) => void>()
  const container = prerender(<EmailForm onCommit={committed} />)

  hydrate({ container, element: <EmailForm onCommit={committed} typedAfterHydration={TYPED} /> })

  expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue(TYPED)
  expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent(TYPED)
})

it("hands a key pressed once the form took the field straight to the form", async () => {
  const committed = vi.fn<(value: string) => void>()
  const container = prerender(<EmailForm onCommit={committed} />)
  hydrate({ container, element: <EmailForm onCommit={committed} /> })
  const field = screen.getByRole("textbox", { name: "Email" })
  const user = userEvent.setup()

  await user.type(field, TYPED)

  expect(field).toHaveValue(TYPED)
  expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent(TYPED)
})
