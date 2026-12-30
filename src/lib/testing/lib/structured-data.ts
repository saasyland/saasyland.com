import { HTTP } from "~/src/modules/_core/constants/http"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

export const structuredData = () =>
  testingZodSchemas.jsonText.parse(document.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)?.textContent)
