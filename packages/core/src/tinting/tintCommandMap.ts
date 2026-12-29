import type { ITintFormula } from "./resolveTintFormula";
import type {
  IAddedTintShade,
  IMachineLastPrice,
  ITintChargeRow,
  ITintShade,
  TintChargesSaveInput,
  TintCustomShadeSaveInput,
  TintMachineLastPriceInput,
  TintRepeatListInput,
  TintResolveInput,
  TintSaveVersionInput,
  TintShadesAddInput,
  TintShadesSearchInput,
} from "./tintCommands";
import type { ITintRepeat, ITintResolved } from "./tintResults";
import type { ITintFormulaVersion, TintFormulasListInput } from "../catalogue/historyCommands";

type NoInput = Record<string, never>;

/** The tint.* commands of spec 002 (contracts/ipc-commands.md, US3). */
export interface ITintCommandMap {
  "tint.shades.search": [TintShadesSearchInput, { shades: ITintShade[] }];
  "tint.shades.add": [TintShadesAddInput, { shade: IAddedTintShade }];
  "tint.machine.lastPrice": [TintMachineLastPriceInput, IMachineLastPrice | null];
  "tint.resolve": [TintResolveInput, ITintResolved];
  "tint.customShade.save": [TintCustomShadeSaveInput, { shade: ITintShade; formula: ITintFormula }];
  "tint.formula.saveVersion": [TintSaveVersionInput, { formula: ITintFormula }];
  "tint.repeat.list": [TintRepeatListInput, { shades: ITintRepeat[] }];
  "tint.charges.list": [NoInput, { rules: ITintChargeRow[] }];
  "tint.charges.save": [TintChargesSaveInput, { rules: ITintChargeRow[] }];
  "tint.formulas.list": [TintFormulasListInput, { formulas: ITintFormulaVersion[] }];
}

export const TINT_COMMAND_NAMES = [
  "tint.shades.search",
  "tint.shades.add",
  "tint.machine.lastPrice",
  "tint.resolve",
  "tint.customShade.save",
  "tint.formula.saveVersion",
  "tint.repeat.list",
  "tint.charges.list",
  "tint.charges.save",
  "tint.formulas.list",
] as const satisfies readonly (keyof ITintCommandMap)[];
