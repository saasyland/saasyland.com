import { type JSX, type PropsWithChildren, StrictMode, createRef } from "react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"

import { useForm } from "@tanstack/react-form"
import { act, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { EmailField } from "~/src/lib/forms/__test__/typed-before-hydration/email-field"
import { NoteField } from "~/src/lib/forms/__test__/typed-before-hydration/note-field"

import { Input } from "~/src/presentation/components/shadcn/input"

const TYPED = "ada@gmial.com"

const NOTE = "Asked by email within the refund window"

const INVALID_EMAIL = "Enter a valid email address"

const EmailForm = ({ children }: PropsWithChildren): JSX.Element => {
  const form = useForm({
    defaultValues: { email: "" },
    listeners: { onBlur: validateOnBlur },
    validators: { onChange: testingZodSchemas.emailForm },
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
          {children}
          <output aria-label="Form value">{field.state.value}</output>
          {isFieldInvalid(field) && <p role="alert">{INVALID_EMAIL}</p>}
        </>
      )}
    </form.Field>
  )
}

const handlers = () => ({ onBlur: vi.fn<() => void>(), onValueChange: vi.fn<(value: string) => void>() })

const emailField = (): HTMLInputElement => screen.getByRole("textbox", { name: "Email" })

const typeInto = ({ field, text }: { readonly field: HTMLInputElement; readonly text: string }): void => {
  for (const key of text) {
    Reflect.set(HTMLInputElement.prototype, "value", `${field.value}${key}`, field)
    field.dispatchEvent(new Event("input", { bubbles: true }))
  }
}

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

describe("a field typed in before hydration", () => {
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
    const { onBlur, onValueChange } = handlers()
    const container = prerender(<Input aria-label="Email" />)
    Reflect.set(screen.getByRole("textbox", { name: "Email" }), "value", TYPED)

    hydrate({
      container,
      element: (
        <StrictMode>
          <Input
            aria-label="Email"
            onBlur={onBlur}
            onChange={(event) => {
              onValueChange(event.target.value)
            }}
          />
        </StrictMode>
      ),
    })

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(TYPED)
    expect(onBlur).toHaveBeenCalledOnce()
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
    const container = prerender(<EmailForm />)
    const field = screen.getByRole("textbox", { name: "Email" })
    Reflect.set(field, "value", "ada")

    hydrate({ container, element: <EmailForm /> })

    expect(field).toHaveValue("ada")
    expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent("ada")
    expect(screen.getByRole("alert")).toHaveTextContent(INVALID_EMAIL)
  })

  it("leaves an email typed before the page hydrated in the field while React commits, so a key pressed before the form takes it adds to it", () => {
    const committed = vi.fn<(value: string) => void>()
    const form = (
      <EmailForm>
        <span
          ref={() => {
            committed(emailField().value)
          }}
        />
      </EmailForm>
    )
    const container = prerender(form)
    Reflect.set(screen.getByRole("textbox", { name: "Email" }), "value", "ad")

    hydrate({ container, element: form })

    expect(committed).toHaveBeenNthCalledWith(1, "ad")
    expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent("ad")
  })

  it("keeps every key pressed after React hydrated the field and before the form subscribed to its state, and gives the form the whole text", () => {
    const form = (
      <EmailForm>
        <span
          ref={() => {
            typeInto({ field: emailField(), text: TYPED })
          }}
        />
      </EmailForm>
    )
    const container = prerender(form)

    hydrate({ container, element: form })

    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue(TYPED)
    expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent(TYPED)
  })

  it("hands a key pressed once the form took the field straight to the form", async () => {
    const container = prerender(<EmailForm />)
    hydrate({ container, element: <EmailForm /> })
    const field = screen.getByRole("textbox", { name: "Email" })
    const user = userEvent.setup()

    await user.type(field, TYPED)

    expect(field).toHaveValue(TYPED)
    expect(screen.getByRole("status", { name: "Form value" })).toHaveTextContent(TYPED)
  })
})
