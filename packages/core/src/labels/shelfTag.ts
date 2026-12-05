import { formatRupees, perUnitPricePaise, type Paise } from "../money";

/** What a shelf tag says (spec 002 T077, FR-ITM-013), in words ready to print. */
export interface IShelfTag {
  name: string;
  price: string;
  /** "₹362.50 per litre", or null when the declared quantity is not in litres or kg */
  unitPrice: string | null;
  location: string | null;
}

/** Declared units a shelf tag can price per whole unit, and how many thousandths make one. */
const PER_UNIT: Record<string, { unit: string; milliPerUnit: number }> = {
  litre: { unit: "litre", milliPerUnit: 1_000 },
  ml: { unit: "litre", milliPerUnit: 1_000_000 },
  kg: { unit: "kg", milliPerUnit: 1_000 },
};

/** The shelf tag of an item: name, price, the price per litre or kg, and its rack. */
export function shelfTagOf(item: {
  name: string;
  pricePaise: Paise;
  declaredQtyMilli: number | null;
  declaredUom: string | null;
  locationTag: string | null;
}): IShelfTag {
  const per = item.declaredUom ? PER_UNIT[item.declaredUom] : undefined;
  const unitPrice =
    per && item.declaredQtyMilli && item.declaredQtyMilli > 0
      ? `${formatRupees(perUnitPricePaise(item.pricePaise, (item.declaredQtyMilli * 1_000) / per.milliPerUnit))} per ${per.unit}`
      : null;
  return {
    name: item.name,
    price: formatRupees(item.pricePaise),
    unitPrice,
    location: item.locationTag,
  };
}
