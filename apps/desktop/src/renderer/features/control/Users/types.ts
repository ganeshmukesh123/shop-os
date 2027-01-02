import type { RoleCode } from "@shopos/core";

export interface IUserDraft {
  id?: string;
  name: string;
  role: RoleCode;
  pin: string;
  discountPercent: string;
  discountRupees: string;
}

export interface IUserFormProps {
  draft: IUserDraft;
  isBusy: boolean;
  onChange: (patch: Partial<IUserDraft>) => void;
  onSubmit: () => void;
  onCancel: () => void;
}
