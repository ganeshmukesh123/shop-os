import { uiText } from "../../../../../shared/text/strings";

/** "size" gives "Size": the attribute's screen name, or its key when it has none. */
export const attributeName = (key: string) =>
  uiText.family.attributeNames[key as keyof typeof uiText.family.attributeNames] ?? key;
