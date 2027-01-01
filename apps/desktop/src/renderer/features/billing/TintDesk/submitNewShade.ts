import type { IAddedTintShade } from "@shopos/core";
import { ApiError, call, messageOf } from "../../../shared/api/api";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import type { ISelectedShade } from "./types";

const toSelectedShade = (shade: IAddedTintShade): ISelectedShade => ({
  id: shade.id,
  brandId: shade.brandId,
  brandName: shade.brandName,
  code: shade.code,
  name: shade.name,
});

function existingShadeFromError(caughtError: unknown): IAddedTintShade | undefined {
  const isDuplicateError = caughtError instanceof ApiError && caughtError.code === "SHADE_EXISTS";
  if (!isDuplicateError) {
    return undefined;
  }
  return (caughtError.details as { shade?: IAddedTintShade } | undefined)?.shade;
}

/** Saves a counter-added shade, or auto-selects the existing shade on SHADE_EXISTS (spec 020 US3). */
export async function submitNewShade(
  input: { brandId: string; code: string; name: string },
  onSaved: (shade: ISelectedShade, notice?: string) => void,
): Promise<string | null> {
  const text = uiText.bill.tintDesk;
  try {
    const response = await call("tint.shades.add", {
      brandId: input.brandId,
      code: input.code,
      name: input.name.trim() || undefined,
    });
    onSaved(toSelectedShade(response.shade));
    return null;
  } catch (caughtError) {
    const existing = existingShadeFromError(caughtError);
    if (existing) {
      const notice = fillText(text.shadeAlreadyExisted, {
        shade: `${existing.brandName} ${existing.code}`,
      });
      onSaved(toSelectedShade(existing), notice);
      return null;
    }
    return messageOf(caughtError);
  }
}
