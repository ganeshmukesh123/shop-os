import type { ISessionUser } from "./sessionCommands";
import type { RoleCode } from "./permissions";
interface IUserProfile extends ISessionUser {
  isActive: boolean;
}
type Saved = { user: IUserProfile };
type Details = { name: string; role: RoleCode };
export interface IUserCommands {
  "users.list": [Record<string, never>, { users: IUserProfile[] }];
  "users.save": [Details & ({ id: string; pin?: never } | { pin: string; id?: never }), Saved];
  "users.setActive": [{ id: string; active: boolean }, Saved];
  "users.resetPin": [{ id: string; pin: string }, Saved];
}
export const USER_NAMES = [
  "users.list",
  "users.save",
  "users.setActive",
  "users.resetPin",
] as const satisfies readonly (keyof IUserCommands)[];
