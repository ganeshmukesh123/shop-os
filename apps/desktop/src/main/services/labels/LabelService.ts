import fs from "node:fs/promises";
import { CoreError } from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import type { IHtmlRenderer } from "../PrintService";
import { renderLabelsHtml, type ILabelItem, type LabelKind, type LabelLayout } from "./labelHtml";

/** A label printer's roll is about this wide (OI-6 open: the shop's own printer may differ). */
const SINGLE_LABEL_WIDTH_MM = 50;

export interface ILabelRequest {
  variantIds: readonly string[];
  layout: LabelLayout;
  kind: LabelKind;
}

const messageOf = (caughtError: unknown) =>
  caughtError instanceof Error ? caughtError.message : String(caughtError);

/**
 * labels.exportPdf and labels.print (spec 002 T077, research D13): barcode labels or shelf tags
 * for the chosen items, through the same renderer as bills. Nothing here writes to the database.
 */
export class LabelService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly renderer: IHtmlRenderer,
  ) {}

  async exportPdf(request: ILabelRequest & { filePath: string }): Promise<{ filePath: string }> {
    const { html } = this.html(request);
    try {
      const paper = request.layout === "sheet65" ? "A4" : "receipt";
      const pdf = await this.renderer.toPdf(html, paper, SINGLE_LABEL_WIDTH_MM);
      await fs.writeFile(request.filePath, pdf);
      return { filePath: request.filePath };
    } catch (caughtError) {
      throw new CoreError("WRITE_FAILED", `Could not create the PDF: ${messageOf(caughtError)}`);
    }
  }

  async print(request: ILabelRequest): Promise<{ printed: number }> {
    const { html, count } = this.html(request);
    const result = await this.renderer.print(html);
    if (!result.success) {
      throw new CoreError(
        "PRINT_FAILED",
        `The labels did not print: ${result.reason ?? "unknown reason"}`,
      );
    }
    return { printed: count };
  }

  /** The labels' HTML, or NO_ITEMS when none of the chosen items is here. */
  private html(request: ILabelRequest): { html: string; count: number } {
    const families = new FamilyRepository(this.db, this.ctx);
    const items: ILabelItem[] = request.variantIds.flatMap((variantId) => {
      const variant = families.getVariant(variantId);
      return variant
        ? [
            {
              itemCode: variant.itemCode,
              name: variant.displayName,
              pricePaise: variant.sellingPricePaise,
              declaredQtyMilli: variant.declaredQtyMilli,
              declaredUom: variant.declaredUom,
              locationTag: variant.locationTag,
            },
          ]
        : [];
    });
    if (items.length === 0) throw new CoreError("NO_ITEMS", "Choose at least one item for labels");
    return { html: renderLabelsHtml(items, request.layout, request.kind), count: items.length };
  }
}
