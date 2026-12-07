import type { IDraftLine, IDraftLineResult } from "@shopos/core";

export interface IUnitSelectProps {
  line: IDraftLine;
  chosen: string;
  onChange: (patch: Partial<IDraftLine>) => void;
}

export interface ILineUnitCellProps {
  line: IDraftLine;
  result: IDraftLineResult;
  onChange: (patch: Partial<IDraftLine>) => void;
}
