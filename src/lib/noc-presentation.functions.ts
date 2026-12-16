import { createServerFn } from "@tanstack/react-start";
import { nocPresentationPatchSchema } from "./noc-presentation";
export const getNocPresentation = createServerFn({ method: "GET" }).handler(async () => {
  const { readNocPresentation } = await import("./noc-presentation.server");
  return readNocPresentation();
});
/** Shared appearance is readable publicly; only a verified editor may save. */
export const saveNocPresentation = createServerFn({ method: "POST" })
  .inputValidator((input) => nocPresentationPatchSchema.parse(input))
  .handler(async ({ data }) => {
    const { requireNocEditor } = await import("./noc-edit.server");
    await requireNocEditor();
    const { writeNocPresentation } = await import("./noc-presentation.server");
    return writeNocPresentation(data);
  });
