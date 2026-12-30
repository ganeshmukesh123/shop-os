export const ACCESS_IDS = {
  name: "access-name",
  pin: "access-pin",
  confirm: "access-confirm",
  account: "access-account",
  submit: "access-submit",
  error: "access-error",
  code: "access-code",
  print: "access-print",
  saved: "access-saved",
  forgot: "access-forgot",
  recovery: "access-recovery",
  lock: "access-lock",
  exit: "access-exit",
  retry: "access-retry",
} as const;
export type AccessMode = "setup" | "recover" | "login" | "unlock";
