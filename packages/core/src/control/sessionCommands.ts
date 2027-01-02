import type { RoleCode } from "./permissions";
export interface ISessionUser {
  id: string;
  name: string;
  role: RoleCode;
}
export interface ISessionDisplay {
  needsSetup: boolean;
  accounts: { id: string; name: string }[];
  user?: ISessionUser;
  permissions?: string[];
  isLocked: boolean;
}
type Empty = Record<string, never>;
type Login = [
  { userId: string; pin: string },
  { user: ISessionUser; role: RoleCode; permissions: string[] },
];
export interface ISessionCommands {
  "session.current": [Empty, ISessionDisplay];
  "session.setupOwner": [
    { name: string; pin: string },
    { user: { id: string; name: string }; recoveryCode: string },
  ];
  "session.recoverOwner": [{ recoveryCode: string; newPin: string }, { newRecoveryCode: string }];
  "session.signIn": Login;
  "session.switchUser": Login;
  "session.signOut": [Empty, Empty];
  "session.lock": [Empty, Empty];
  "session.touch": [Empty, { lockAtMs: number }];
}
export const SESSION_NAMES = [
  "session.current",
  "session.setupOwner",
  "session.recoverOwner",
  "session.signIn",
  "session.switchUser",
  "session.signOut",
  "session.lock",
  "session.touch",
] as const satisfies readonly (keyof ISessionCommands)[];
