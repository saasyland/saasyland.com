import { env } from "cloudflare:workers"

import { describe, expect, it, vi } from "vite-plus/test"

import { R2 } from "~/src/integrations/cloudflare-r2/r2.constants"
import { deleteObjectsOfDeletedRows } from "~/src/integrations/cloudflare-r2/r2.utils"

const keysOf = (count: number): string[] => Array.from({ length: count }, (_, index) => `orphans/${index}.pdf`)

describe(deleteObjectsOfDeletedRows, () => {
  it("deletes more keys than one R2 call takes in calls of at most that many, and removes every object", async () => {
    const keys = keysOf(R2.DELETE_KEYS_MAX + 1)
    await Promise.all(keys.map((key) => env.MEDIA.put(key, "file")))
    const deletes = vi.spyOn(env.MEDIA, "delete")

    await deleteObjectsOfDeletedRows({ bucket: env.MEDIA, keys })

    const left = await env.MEDIA.list({ prefix: "orphans/" })

    expect(deletes.mock.calls.map(([batch]) => [batch].flat().length)).toStrictEqual([R2.DELETE_KEYS_MAX, 1])
    expect(left.objects).toStrictEqual([])
  })

  it("asks R2 nothing when there are no keys", async () => {
    const deletes = vi.spyOn(env.MEDIA, "delete")

    await deleteObjectsOfDeletedRows({ bucket: env.MEDIA, keys: [] })

    expect(deletes).not.toHaveBeenCalled()
  })

  it("logs a delete that R2 refuses instead of failing a request whose rows are already gone", async () => {
    const failure = new Error("R2 is unavailable")
    vi.spyOn(env.MEDIA, "delete").mockRejectedValueOnce(failure)
    const logged = vi.spyOn(console, "error").mockReturnValue()

    await expect(deleteObjectsOfDeletedRows({ bucket: env.MEDIA, keys: keysOf(2) })).resolves.toBeUndefined()

    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ keys: 2 }), failure)
  })

  it("is checked against a test double that refuses a delete of more keys than R2 takes", async () => {
    await expect(env.MEDIA.delete(keysOf(R2.DELETE_KEYS_MAX + 1))).rejects.toThrow(RangeError)
    await expect(env.MEDIA.delete(keysOf(R2.DELETE_KEYS_MAX))).resolves.toBeUndefined()
  })
})
