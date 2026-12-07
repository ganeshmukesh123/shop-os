import {
  exceptionsListInput,
  exceptionsResolveInput,
  itemsCheckDuplicatesInput,
  itemsMergeListInput,
  itemsLookupBarcodeInput,
  itemsMergeInput,
  itemsMergeReverseInput,
  variantsSetBarcodesInput,
  variantsSetSearchNamesInput,
  itemsHistoryInput,
  type IMergeCommandMap,
  type ItemsLookupBarcodeInput,
} from "@shopos/core";
import { cmd } from "./command";
import type { Handlers, IServices } from "./handlers";

/** Spec 002 T047: barcode lookup, the duplicate check, merges and their log, and data issues. */
export function createMergeHandlers({
  barcodes,
  dataIssues,
  duplicates,
  merges,
  variantCodes,
  history,
}: IServices): Pick<Handlers, keyof IMergeCommandMap> {
  return {
    "items.lookupBarcode": cmd<"items.lookupBarcode">(
      itemsLookupBarcodeInput,
      (input: ItemsLookupBarcodeInput) => barcodes.lookup(input.code),
    ),
    "items.checkDuplicates": cmd<"items.checkDuplicates">(itemsCheckDuplicatesInput, (input) =>
      duplicates.check(input),
    ),
    "items.merge": cmd<"items.merge">(itemsMergeInput, (input) => merges.merge(input)),
    "items.merge.reverse": cmd<"items.merge.reverse">(itemsMergeReverseInput, (input) =>
      merges.reverse(input),
    ),
    "items.merge.list": cmd<"items.merge.list">(itemsMergeListInput, (input) => merges.list(input)),
    "exceptions.list": cmd<"exceptions.list">(exceptionsListInput, (input) =>
      dataIssues.list(input),
    ),
    "exceptions.resolve": cmd<"exceptions.resolve">(exceptionsResolveInput, (input) =>
      dataIssues.resolve(input),
    ),
    "variants.setBarcodes": cmd<"variants.setBarcodes">(variantsSetBarcodesInput, (input) =>
      variantCodes.setBarcodes(input),
    ),
    "variants.setSearchNames": cmd<"variants.setSearchNames">(
      variantsSetSearchNamesInput,
      (input) => variantCodes.setSearchNames(input),
    ),
    "items.history": cmd<"items.history">(itemsHistoryInput, (input) => history.history(input)),
  };
}
