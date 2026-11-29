export interface IValuesStepProps {
  axisKeys: readonly string[];
  valuesText: Readonly<Record<string, string>>;
  onChange: (key: string, valuesText: string) => void;
  onPreview: () => void;
}
