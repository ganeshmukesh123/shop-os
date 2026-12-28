import type { EditFamilyState } from "../../hooks/useEditFamily";
import type { INamedOption } from "../FamilyDetailsFields/types";

export interface IEditFamilyBodyProps {
  edit: EditFamilyState;
  lists: { categories: readonly INamedOption[]; brands: readonly INamedOption[] };
  hasLoadError: boolean;
}
