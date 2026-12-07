import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Toast } from "radix-ui";
import { StatusMessage } from "../StatusMessage/StatusMessage";
import type { StatusRole } from "../status.types";
import { uiText } from "../../text/strings";
import { TOAST_TEST_IDS as TEST_IDS } from "./constants";

type Kind = "success" | "error";

/** Each kind of toast is a status message, so it always opens with a word, never a colour alone. */
const TOAST_STATUS: Record<Kind, { role: StatusRole; label: string }> = {
  error: { role: "danger", label: uiText.status.error },
  success: { role: "success", label: uiText.status.done },
};
interface IMsg {
  id: number;
  kind: Kind;
  text: string;
}
const Ctx = createContext<(kind: Kind, text: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

/** Global toast host. Kind is always spelled out in text ("Error:"), never colour alone. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msgs, setMsgs] = useState<IMsg[]>([]);
  const push = useCallback((kind: Kind, text: string) => {
    setMsgs((previousMessages) => [
      ...previousMessages,
      { id: Date.now() + Math.random(), kind, text },
    ]);
  }, []);
  return (
    <Ctx.Provider value={push}>
      <Toast.Provider swipeDirection="right" duration={TOAST_DURATION_MILLISECONDS}>
        {children}
        {msgs.map((toastMessage) => (
          <Toast.Root
            data-testid={TEST_IDS.toast}
            key={toastMessage.id}
            // Radix: "foreground" announces at once (errors), "background" waits for a pause (success).
            type={toastMessage.kind === "error" ? "foreground" : "background"}
            duration={toastMessage.kind === "error" ? 10000 : 3500}
            onOpenChange={(isOpen) =>
              !isOpen &&
              setMsgs((previousMessages) =>
                previousMessages.filter((otherMessage) => otherMessage.id !== toastMessage.id),
              )
            }
            className="shopos-toast"
          >
            <StatusMessage
              testId={TEST_IDS.message}
              role={TOAST_STATUS[toastMessage.kind].role}
              label={TOAST_STATUS[toastMessage.kind].label}
            >
              <Toast.Description asChild>
                <span data-testid={TEST_IDS.text}>{toastMessage.text}</span>
              </Toast.Description>
            </StatusMessage>
          </Toast.Root>
        ))}
        <Toast.Viewport data-testid={TEST_IDS.viewport} className="shopos-toast-viewport" />
      </Toast.Provider>
    </Ctx.Provider>
  );
}
const TOAST_DURATION_MILLISECONDS = 5000;
