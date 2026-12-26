const refusalReasons = new WeakMap<Response, string>()

export const refuse = ({
  body,
  reason,
  status,
}: {
  readonly body: unknown
  readonly reason: string
  readonly status: number
}): Response => {
  const response = Response.json(body, { status })
  refusalReasons.set(response, reason)

  return response
}

export const refusalReason = (response: Response): string | undefined => refusalReasons.get(response)
