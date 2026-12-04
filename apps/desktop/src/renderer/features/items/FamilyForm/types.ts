import type { IFamily } from "@shopos/core";
import type { ICatalogueLists } from "../hooks/useCatalogueLists";

/** The lists come from the caller (catalogue.* commands); the form itself fetches nothing else. */
export interface IFamilyFormProps {
  catalogue: Readonly<ICatalogueLists>;
  onClose: () => void;
  onSaved: (family: IFamily) => void;
}
