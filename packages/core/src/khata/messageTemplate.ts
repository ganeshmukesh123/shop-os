import { CoreError } from "../errors";
import { formatRupees, type Paise } from "../money";

export const ALLOWED_TEMPLATE_PLACEHOLDERS = [
  "name",
  "amount",
  "oldest_bill",
  "upi_id",
  "shop_name",
] as const;

export type TemplatePlaceholder = (typeof ALLOWED_TEMPLATE_PLACEHOLDERS)[number];

const ALLOWED_SET: ReadonlySet<string> = new Set(ALLOWED_TEMPLATE_PLACEHOLDERS);
const PLACEHOLDER_RE = /\{([^{}]+)\}/g;

export interface IMessageTemplateValues {
  name: string;
  amountPaise: Paise;
  oldestBill?: string;
  upiId?: string;
  shopName: string;
}

export function validateTemplatePlaceholders(template: string): void {
  const matches = template.matchAll(PLACEHOLDER_RE);
  for (const match of matches) {
    const key = match[1] ?? "";
    if (!ALLOWED_SET.has(key)) {
      throw new CoreError("UNKNOWN_PLACEHOLDER", `Unknown template placeholder: {${key}}`);
    }
  }
}

export function renderMessageTemplate(template: string, values: IMessageTemplateValues): string {
  validateTemplatePlaceholders(template);
  const replacements: Record<TemplatePlaceholder, string> = {
    name: values.name,
    amount: formatRupees(values.amountPaise),
    oldest_bill: values.oldestBill ?? "",
    upi_id: values.upiId ?? "",
    shop_name: values.shopName,
  };
  return template.replace(
    PLACEHOLDER_RE,
    (_fullMatch, key: string) => replacements[key as TemplatePlaceholder] ?? "",
  );
}
