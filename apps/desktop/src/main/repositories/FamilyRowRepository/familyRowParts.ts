import {
  familyStockTotal,
  type IFamilyRowAxis,
  type IItemListFamilyRow,
  type IUnitStock,
} from "@shopos/core";

/** One family's figures over its items in the tile (SQL `GROUP BY family_id`). */
export interface IFamilyAggregate {
  familyId: string;
  name: string;
  axisKeysJson: string;
  itemCount: number;
  minPricePaise: number;
  maxPricePaise: number;
  needsCorrectionCount: number;
}

/** One tile item's family and attribute values, for counting values per attribute. */
export interface IFamilyItemAxes {
  familyId: string;
  axesJson: string;
}

const parseObject = (json: string): Record<string, string> =>
  JSON.parse(json) as Record<string, string>;

/** How many different values each attribute has among a family's items: { base_type: 3 }. */
export function countAxisValues(
  items: readonly IFamilyItemAxes[],
): Map<string, Map<string, number>> {
  const valuesByFamily = new Map<string, Map<string, Set<string>>>();
  items.forEach(({ familyId, axesJson }) => {
    const valuesByKey = valuesByFamily.get(familyId) ?? new Map<string, Set<string>>();
    Object.entries(parseObject(axesJson)).forEach(([key, value]) => {
      valuesByKey.set(key, (valuesByKey.get(key) ?? new Set<string>()).add(value));
    });
    valuesByFamily.set(familyId, valuesByKey);
  });
  return new Map(
    [...valuesByFamily].map(([familyId, valuesByKey]) => [
      familyId,
      new Map([...valuesByKey].map(([key, values]) => [key, values.size])),
    ]),
  );
}

/** The family row: attributes in the family's grid order, price range, stock in one unit or none. */
export function toFamilyRow(
  aggregate: IFamilyAggregate,
  valueCounts: ReadonlyMap<string, number>,
  unitStocks: readonly IUnitStock[],
): IItemListFamilyRow {
  const axisKeys = JSON.parse(aggregate.axisKeysJson) as string[];
  const axes: IFamilyRowAxis[] = axisKeys.map((key) => ({
    key,
    valueCount: valueCounts.get(key) ?? 0,
  }));
  const stockTotal = familyStockTotal(unitStocks);
  return {
    kind: "family",
    familyId: aggregate.familyId,
    name: aggregate.name,
    axes,
    itemCount: aggregate.itemCount,
    minPricePaise: aggregate.minPricePaise,
    maxPricePaise: aggregate.maxPricePaise,
    stockMilli: stockTotal?.stockMilli ?? null,
    unit: stockTotal?.unit ?? null,
    needsCorrectionCount: aggregate.needsCorrectionCount,
    matchedVariantId: null,
  };
}
