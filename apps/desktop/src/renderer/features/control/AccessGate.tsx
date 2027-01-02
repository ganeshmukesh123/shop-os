import { useLayoutEffect, useRef, createContext, useContext, type ReactNode } from "react";
import { Button, Card, Flex, Heading, Text } from "@radix-ui/themes";
import { LockClosedIcon, ExitIcon } from "@radix-ui/react-icons";
import { uiText } from "../../shared/text/strings";
import { ACCESS_IDS as ids } from "./constants";
import { useAccess } from "./useAccess";
import { AccessForm } from "./AccessForm";
import "./access.css";

const labels = uiText.access;
type Access = ReturnType<typeof useAccess>;
const Counter = createContext<Access | null>(null);

export function useRoleAccess() {
  const access = useContext(Counter);
  const user = access?.state?.user;
  const permissions = access?.state?.permissions;
  const can = (permission: string) =>
    !user || permissions === undefined ? true : permissions.includes(permission);
  const canAccessRoute = (route: "items" | "bill" | "bills" | "tinting" | "settings"): boolean => {
    if (!user || permissions === undefined) return true;
    const ROUTE_ACCESS: Record<typeof route, boolean> = {
      items: true,
      bill: can("bill.create"),
      bills: can("bill.create") || user.role === "accountant",
      tinting: can("item.edit") || can("price.edit"),
      settings: true,
    };
    return ROUTE_ACCESS[route];
  };
  return { user, can, canAccessRoute };
}
export function CounterControls({ collapsed }: { collapsed: boolean }) {
  const access = useContext(Counter);
  if (!access?.state?.user) return null;
  return (
    <Flex direction="column" mt="auto" gap="2">
      {!collapsed && (
        <Text size="2" weight="medium">
          {access.state.user.name}
        </Text>
      )}
      <Button
        title={labels.lock}
        aria-label={labels.lock}
        data-testid={ids.lock}
        variant="soft"
        onClick={() => void access.end("session.lock")}
      >
        <LockClosedIcon />
        {!collapsed && labels.lock}
      </Button>
      <Button
        title={labels.exit}
        aria-label={labels.exit}
        data-testid={ids.exit}
        variant="soft"
        color="gray"
        onClick={() => void access.end("session.signOut")}
      >
        <ExitIcon />
        {!collapsed && labels.exit}
      </Button>
    </Flex>
  );
}
function AccessContent({ access }: { access: Access }) {
  if (access.code)
    return (
      <Flex direction="column" gap="4">
        <Heading>{labels.codeTitle}</Heading>
        <Text size="2">{labels.codeNote}</Text>
        <Text as="div" align="center" size="6" weight="bold" data-testid={ids.code}>
          {access.code}
        </Text>
        <Button variant="soft" onClick={access.print} data-testid={ids.print}>
          {labels.print}
        </Button>
        <Button onClick={access.saved} data-testid={ids.saved}>
          {labels.saved}
        </Button>
      </Flex>
    );
  if (!access.state)
    return (
      <Flex direction="column" gap="3">
        {access.error || labels.wait}
        {access.error && (
          <Button data-testid={ids.retry} onClick={() => void access.refresh()}>
            {labels.retry}
          </Button>
        )}
      </Flex>
    );
  return <AccessForm key={access.mode} access={access} />;
}
function ScreenShield({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (dialog.showModal) dialog.showModal();
    else dialog.open = true;
    const blockShortcut = (event: KeyboardEvent) => {
      if (event.key === "Escape") event.preventDefault();
      if (event.key === "Escape" || event.ctrlKey || event.metaKey) event.stopPropagation();
    };
    window.addEventListener("keydown", blockShortcut, true);
    return () => {
      dialog.close?.();
      window.removeEventListener("keydown", blockShortcut, true);
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onFocus={(event) => event.stopPropagation()}
      className="access-shield"
      aria-label={uiText.appName}
      onCancel={(event) => event.preventDefault()}
    >
      {children}
    </dialog>
  );
}
export function AccessGate({ children }: { children: ReactNode }) {
  const access = useAccess();
  const { state, code } = access;
  const showAccess = !state?.user || state.isLocked || !!code;
  return (
    <Counter.Provider value={access}>
      {state?.user && !code && <div hidden={showAccess}>{children}</div>}
      {showAccess && (
        <ScreenShield>
          <Flex className="access-layer" align="center" justify="center" p="4">
            <Card size="4" className="access-card">
              <Text as="div" color="indigo" weight="bold" size="3" mb="4">
                {uiText.appName}
              </Text>
              <AccessContent access={access} />
            </Card>
          </Flex>
        </ScreenShield>
      )}
    </Counter.Provider>
  );
}
