export interface IInlineSelectOption<TValue extends string> {
  value: TValue;
  label: string;
}

export interface IInlineSelectTestIds {
  select: string;
  option: string;
}

export interface IInlineSelectProps<TValue extends string> {
  testIds: IInlineSelectTestIds;
  label: string;
  value: TValue;
  options: readonly IInlineSelectOption<TValue>[];
  isDisabled: boolean;
  onChange: (value: TValue) => void;
}
