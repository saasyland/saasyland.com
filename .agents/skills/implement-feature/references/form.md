# Forms

Build or change a form on the shadcn TanStack Form pattern, with the module's Zod schema, errors shown after a field is left, an enabled submit button and translated messages, when a form or a dialog has inputs.

## Read first

- `content/docs/conventions/forms-and-tables.en-US.mdx`, section "Forms", for the rules and for when errors show.
- `content/docs/guides/forms-and-validation.en-US.mdx` for building a form step by step.
- `src/presentation/components/custom/newsletter/newsletter-form.tsx` as the smallest form to copy, and `src/presentation/components/custom/admin/courses/course-form.tsx` with `course-text-fields.tsx` for fields that several forms share.

## Steps

- Call `useForm` from `@tanstack/react-form` with a schema of the module's `<table>.zod.ts` as the one `onChange` validator, and build no schema in a component or hook. The server parses the same schema, so write no `onSubmit` copy.
- When the reader types a number or a date in their own language, turn the texts into the server function's input in `<table>.form.ts`, as `refundTerms` does, and validate that input with `fieldErrorsOf(schema.safeParse(…))`. A `.zod.ts` file never imports the parsers of `@internationalized`.
- Add `listeners: { onBlur: validateOnBlur }` from `src/integrations/tanstack-form/form.fields.ts`, and type the default values through the module interface, as `newCourseValues` in `src/modules/course/course.form.ts` does.
- Render `<form noValidate>` and submit with `submitForm({ event, form })` from `src/integrations/tanstack-form/form.submit.ts`, which shows every error and focuses the first invalid control. In a dialog, `DialogForm` does both: give it the `form`.
- Build each field as a shadcn `Field` with `FieldLabel` and `Input`, `Textarea` or `Select`. Read `isFieldInvalid(field)` for `data-invalid`, `aria-invalid` and the error element, call `field.handleBlur` in `onBlur`, and point `aria-describedby` at the error's ID.
- Show errors with `ValidationFieldError` in the module's `<table>.validations` namespace, with the numbers from `<TABLE>.LIMITS`, and make sure the route's layout preloads that namespace.
- Keep the submit button enabled while the form is incomplete; only the mutation's `isPending` disables it.
- After a write that leaves the page, invalidate with `refetchType: "none"` and then navigate; a write that stays on the page, a dialog included, awaits the invalidation.
- In `onSubmit`, call `mutate` from the use case's mutation options. Show a server error with `toast.error(errorMessage(error))`, or under its field with `showFieldError`, and success with a translated `toast.success`.
- Use shadcn or React Aria controls instead of hand-written `<input>`, `<label>` or `<button>` elements, and keep a field that several forms of one area share in one file, as `course-text-fields.tsx` does.
- Keep the form out of skeletons: a `*-pending.tsx` file imports neither the form nor the file that holds it.
- Put every label, placeholder, hint and message in `messages/<locale>/` for all nine locales.
- Add a component test, and list the flow in `e2e/data/<feature>.flows.ts` with the Playwright test that submits the form and asserts the outcome.

## Done when

- `bun run check:types`, `bun run check:i18n` and `bun run check:flows` exit 0.
- `bun run test:coverage` exits 0 at 100%.
- In the browser, a field shows its error only once it is left, the error clears on the keystroke that fixes the value, and pressing submit with mistakes shows every error and focuses the first field to fix.

## Mistakes these steps prevent

- A half-typed field turned red because the touched check from shadcn's guide is set on the first keystroke; `isFieldInvalid` waits until the field is left (#262).
- An `onSubmit` copy of the validator left the passwords' mismatch error red after the other field was corrected, so each form keeps one `onChange` validator (#262).
- The error that appeared when a field was left moved the submit button before the press ended, so the press submitted nothing until submit buttons kept focus in the field (#262).
- A skeleton exported from a form's file carried TanStack Form into every page's entry script (#200).

## Not covered by checks

- Whether the form validates with the module's schema rather than a copy of it.
- Whether the submit button stays enabled and every control is a shadcn or React Aria component; no lint rule flags a hand-written `<input>` or a disabled submit.
- Whether the error timing holds in forms that `e2e/specs/form-validation.spec.ts` does not visit.
