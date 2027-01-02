import type { Paise } from "../money";
import type { IPartyDuplicateGroup, IPartyImportError } from "./partyImportRows";

export interface IPartyImportPreview {
  previewId: string;
  rowsOk: number;
  errors: IPartyImportError[];
  duplicateGroups: IPartyDuplicateGroup[];
  openingTotalPaise: Paise;
}

export interface IPartyImportCommitResult {
  partiesCreated: number;
  openingEntries: number;
}

export interface IPartyImportCommands {
  "import.parties.preview": [{ filePath: string }, IPartyImportPreview];
  "import.parties.commit": [
    { previewId: string; confirmedTotalPaise: Paise },
    IPartyImportCommitResult,
  ];
}

export const PARTY_IMPORT_COMMAND_NAMES = [
  "import.parties.preview",
  "import.parties.commit",
] as const satisfies readonly (keyof IPartyImportCommands)[];
