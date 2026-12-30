import { present } from "~/src/lib/testing/lib/present"

export const fileInput = (container: ParentNode = document): HTMLInputElement =>
  present(container.querySelector<HTMLInputElement>("input[type=file]"))
