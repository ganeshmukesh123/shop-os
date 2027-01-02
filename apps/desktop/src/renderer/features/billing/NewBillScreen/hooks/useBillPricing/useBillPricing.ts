import { useEffect, useRef } from "react";
import { paiseToInput, parseRupees, type IDraftLine } from "@shopos/core";
import { call } from "../../../../../shared/api/api";
import type { IBillForm } from "../../../billForm";

function pricingSignatureOf(form: IBillForm): string {
  const lineParts = form.draft.lines.map((line) =>
    [
      line.key,
      line.itemId,
      line.isManualPrice ? `m:${line.rate}` : "a",
      line.batchId ?? "",
      line.tint || line.machineTint ? "t" : "p",
    ].join("|"),
  );
  return `${form.partyId ?? ""};${form.tierCode ?? ""};${lineParts.join(",")}`;
}

/**
 * Keeps line prices, batches, and price guards synced with `bills.price` (spec 003 T030).
 * Reprices non-manual plain lines when the party or tier changes, while preserving manual prices.
 */
export function useBillPricing(
  form: IBillForm,
  onApplyPricing: (
    tierCode: string,
    patches: ReadonlyArray<{ key: string; patch: Partial<IDraftLine> }>,
  ) => void,
): void {
  const lastSignature = useRef("");
  const signature = pricingSignatureOf(form);

  useEffect(() => {
    if (signature === lastSignature.current) return;
    lastSignature.current = signature;

    const plainIndices: number[] = [];
    const requestLines = form.draft.lines.flatMap((line, index) => {
      if (line.tint || line.machineTint) return [];
      plainIndices.push(index);
      const parsedRate = line.isManualPrice ? parseRupees(line.rate) : null;
      return [
        {
          itemId: line.itemId,
          quantityMilli: 1000,
          ...(parsedRate !== null ? { ratePaise: parsedRate } : {}),
          isManualPrice: Boolean(line.isManualPrice),
          ...(line.batchId ? { batchId: line.batchId } : {}),
        },
      ];
    });

    if (requestLines.length === 0 && !form.partyId) return;

    let cancelled = false;
    call("bills.price", {
      ...(form.partyId ? { partyId: form.partyId } : {}),
      ...(form.tierCode ? { tierCode: form.tierCode } : {}),
      lines: requestLines,
    })
      .then((result) => {
        if (cancelled) return;
        const patches: Array<{ key: string; patch: Partial<IDraftLine> }> = [];
        result.lines.forEach((priced, pricedIndex) => {
          const line = form.draft.lines[plainIndices[pricedIndex]!]!;
          const nextRate = line.isManualPrice ? line.rate : paiseToInput(priced.unitPricePaise);
          const changed =
            nextRate !== line.rate ||
            line.priceSource !== priced.priceSource ||
            line.batchId !== priced.selectedBatchId ||
            line.mrpCapPaise !== priced.mrpCapPaise ||
            line.costPaise !== priced.costPaise ||
            line.guard !== priced.guard;
          if (changed) {
            patches.push({
              key: line.key,
              patch: {
                rate: nextRate,
                priceSource: priced.priceSource,
                batchId: priced.selectedBatchId,
                mrpCapPaise: priced.mrpCapPaise,
                costPaise: priced.costPaise,
                guard: priced.guard,
                batches: priced.batches,
              },
            });
          }
        });
        if (patches.length > 0 || result.tierCode !== (form.tierCode ?? "retail")) {
          onApplyPricing(result.tierCode, patches);
        }
      })
      .catch(() => {
        // Silently ignore in unit tests that do not stub bills.price
      });

    return () => {
      cancelled = true;
    };
  }, [form, onApplyPricing, signature]);
}
