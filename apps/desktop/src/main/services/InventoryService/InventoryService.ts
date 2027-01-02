import {
  CoreError,
  assertQuantity,
  defaultAllowsDecimal,
  isStocklessVariant,
  itemsCreateInput,
  itemsUpdateInput,
  stockAdjustInput,
  type IItem,
  type ItemsCreateInput,
  type ItemsListInput,
  type ItemsUpdateInput,
  type StockAdjustInput,
  type IStockMovement,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { CatalogueRepository } from "../../repositories/CatalogueRepository";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { ItemRepository } from "../../repositories/ItemRepository";
import { StockRepository } from "../../repositories/StockRepository";
import { diffChangedFields } from "../audit/auditDiff";
import { enforceStockAdjustApproval, type IControlActor } from "../BillingService/billApprovals";
import { refuseMergedReactivation } from "../mergedItem";

export class InventoryService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  createItem(raw: ItemsCreateInput, actor?: IControlActor): { item: IItem } {
    const input = itemsCreateInput.parse(raw);
    const allowsDecimal = input.allowsDecimal ?? defaultAllowsDecimal(input.unit);
    assertQuantity(input.openingQtyMilli, allowsDecimal);
    return this.db.transaction((tx) => {
      const items = new ItemRepository(tx, this.ctx);
      const stock = new StockRepository(tx, this.ctx);
      const dupes = items.findActiveByName(input.name);
      if (dupes.length)
        throw new CoreError("DUPLICATE_NAME", "An item with this name already exists", dupes);
      const created = items.create({
        name: input.name,
        unit: input.unit,
        allowsDecimal,
        pricePaise: input.pricePaise,
      });
      new CatalogueRepository(tx, this.ctx).ensureCustomUnit(input.unit, allowsDecimal);
      if (input.openingQtyMilli !== 0) {
        stock.append({
          itemId: created.id,
          quantityMilli: input.openingQtyMilli,
          reason: "opening",
        });
        items.addStockDelta(created.id, input.openingQtyMilli);
      }
      const savedItem = items.get(created.id)!;
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "item.create",
          userId: actor.userId,
          entityType: "item_variant",
          entityId: savedItem.id,
          afterJson: JSON.stringify({
            name: savedItem.name,
            unit: savedItem.unit,
            pricePaise: savedItem.pricePaise,
          }),
        });
      }
      return { item: savedItem };
    });
  }

  updateItem(raw: ItemsUpdateInput, actor?: IControlActor): { item: IItem } {
    const input = itemsUpdateInput.parse(raw);
    return this.db.transaction((tx) => {
      const items = new ItemRepository(tx, this.ctx);
      const current = this.requireShopItem(items, input.id);
      refuseMergedReactivation(new FamilyRepository(tx, this.ctx), {
        variantId: current.id,
        isActive: input.active,
      });
      const willBeActive = input.active ?? current.active;
      if (willBeActive && (input.name !== undefined || input.active === true)) {
        const name = input.name ?? current.name;
        const dupes = items.findActiveByName(name, current.id);
        if (dupes.length)
          throw new CoreError("DUPLICATE_NAME", "An item with this name already exists", dupes);
      }
      const patch: Parameters<ItemRepository["update"]>[1] = { ...input };
      delete (patch as { id?: string }).id;
      if (
        input.unit !== undefined &&
        input.unit !== current.unit &&
        current.stockMilli % 1000 === 0
      ) {
        patch.allowsDecimal = defaultAllowsDecimal(input.unit);
      }
      const updated = items.update(input.id, patch)!;
      new CatalogueRepository(tx, this.ctx).ensureCustomUnit(updated.unit, updated.allowsDecimal);
      if (actor?.audit) {
        const diff = diffChangedFields(
          {
            name: current.name,
            unit: current.unit,
            pricePaise: current.pricePaise,
            active: current.active,
          },
          {
            name: updated.name,
            unit: updated.unit,
            pricePaise: updated.pricePaise,
            active: updated.active,
          },
        );
        if (diff.afterJson) {
          actor.audit.record(tx, {
            action: "item.update",
            userId: actor.userId,
            entityType: "item_variant",
            entityId: updated.id,
            beforeJson: diff.beforeJson,
            afterJson: diff.afterJson,
          });
        }
      }
      return { item: updated };
    });
  }

  adjustStock(
    raw: StockAdjustInput,
    actor?: IControlActor,
  ): { item: IItem; movement: IStockMovement | null } {
    const input = stockAdjustInput.parse(raw);
    if (input.note.trim().length === 0)
      throw new CoreError("NOTE_REQUIRED", "A note is required for a stock adjustment");
    return this.db.transaction((tx) => {
      const items = new ItemRepository(tx, this.ctx);
      const stock = new StockRepository(tx, this.ctx);
      const current = this.requireShopItem(items, input.itemId);
      assertQuantity(input.quantityMilli, current.allowsDecimal);
      if (input.mode === "set" && input.quantityMilli < 0)
        throw new CoreError("INVALID_QUANTITY", "Stock cannot be set below zero");
      const delta =
        input.mode === "add" ? input.quantityMilli : input.quantityMilli - current.stockMilli;
      if (delta === 0) return { item: current, movement: null };
      const movement = stock.append({
        itemId: current.id,
        quantityMilli: delta,
        reason: "adjustment",
        note: input.note.trim(),
      });
      if (actor) {
        enforceStockAdjustApproval(tx, this.ctx, {
          actor,
          itemId: current.id,
          itemName: current.name,
          deltaMilli: delta,
          movementId: movement.id,
          approvalId: input.approvalId,
        });
      }
      items.addStockDelta(current.id, delta);
      const updatedItem = items.get(current.id)!;
      if (actor?.audit) {
        actor.audit.record(tx, {
          action: "stock.adjust",
          userId: actor.userId,
          entityType: "item_variant",
          entityId: current.id,
          beforeJson: JSON.stringify({ stockMilli: current.stockMilli }),
          afterJson: JSON.stringify({ stockMilli: updatedItem.stockMilli, deltaMilli: delta }),
          reason: input.note.trim(),
        });
      }
      return { item: updatedItem, movement };
    });
  }

  listItems(listInput: ItemsListInput): { items: IItem[]; total: number } {
    return new ItemRepository(this.db, this.ctx).list(listInput);
  }

  /** Rejects unknown ids and hidden stockless system variants before any inventory write (spec 020 D4). */
  private requireShopItem(items: ItemRepository, itemId: string): IItem {
    const found = items.getWithSystemKey(itemId);
    const isUnavailable = found === null || isStocklessVariant(found);
    if (isUnavailable) {
      throw new CoreError("NOT_FOUND", "Item not found");
    }
    return found.item;
  }
}
