import { useRef, useState, useEffect } from "react";
import { Button, Flex, Grid, Text, TextField } from "@radix-ui/themes";
import { Cross2Icon } from "@radix-ui/react-icons";
import { uiText } from "../../shared/text/strings";
import { ACCESS_IDS as ids } from "./constants";
import type { useAccess } from "./useAccess";

const labels = uiText.access;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "erase"];

function PinPad({
  setPin,
  focus,
  disabled,
}: {
  setPin: React.Dispatch<React.SetStateAction<string>>;
  focus: () => void;
  disabled: boolean;
}) {
  function press(key: string) {
    focus();
    if (key === "erase") return setPin((value) => value.slice(0, -1));
    if (key === "clear") return setPin("");
    setPin((value) => (value + key).slice(0, 6));
  }
  return (
    <Grid columns="3" gap="2">
      {KEYS.map((key) => {
        const action = key === "erase" || key === "clear";
        const label = action ? labels[key] : key;
        return (
          <Button
            key={key}
            type="button"
            size="4"
            disabled={disabled}
            variant="soft"
            color={action ? "gray" : "indigo"}
            aria-label={label}
            data-testid={action ? ids[key] : ids.digit}
            onClick={() => press(key)}
          >
            {key === "erase" ? <Cross2Icon /> : label}
          </Button>
        );
      })}
    </Grid>
  );
}

export function SignIn({ access }: { access: ReturnType<typeof useAccess> }) {
  const { accounts, selected, select, pin, setPin, pinRef, focus } = usePinEntry(access);
  return (
    <Flex direction="column" gap="3">
      <Flex
        gap="2"
        wrap="wrap"
        role="group"
        aria-label={labels.account}
        data-testid={ids.account}
        className="access-tiles"
      >
        {accounts.map((account) => (
          <Button
            key={account.id}
            size="3"
            type="button"
            disabled={access.busy}
            variant={selected === account.id ? "solid" : "outline"}
            aria-pressed={selected === account.id}
            data-testid={ids.tile}
            onClick={() => {
              select(account.id);
              focus();
              setPin("");
              access.clearError();
            }}
          >
            {account.name}
          </Button>
        ))}
      </Flex>
      <input type="hidden" name="account" value={selected ?? ""} />
      <PinInput pinRef={pinRef} busy={access.busy} pin={pin} onChange={setPin} />
      <PinPad focus={focus} setPin={setPin} disabled={access.busy} />
    </Flex>
  );
}

function PinInput({
  pinRef,
  busy,
  pin,
  onChange,
}: {
  pinRef: React.RefObject<HTMLInputElement>;
  busy: boolean;
  pin: string;
  onChange: (value: string) => void;
}) {
  return (
    <Text as="label" size="2" weight="medium">
      {labels.pin}
      <TextField.Root
        ref={pinRef}
        readOnly={busy}
        type="password"
        name="pin"
        data-testid={ids.pin}
        size="3"
        mt="1"
        inputMode="numeric"
        placeholder={labels.pinHint}
        autoComplete="off"
        maxLength={6}
        pattern="[0-9]{4,6}"
        required
        value={pin}
        onChange={(event) => !busy && onChange(event.target.value.replace(/[^0-9]/g, ""))}
      />
    </Text>
  );
}
function usePinEntry(access: ReturnType<typeof useAccess>) {
  const accounts = access.state?.accounts ?? [];
  const current = access.state?.user?.id;
  const [picked, select] = useState(current);
  const selected =
    accounts.find((account) => account.id === picked)?.id ??
    accounts.find((account) => account.id === current)?.id ??
    accounts[0]?.id;
  const pinRef = useRef<HTMLInputElement>(null);
  const focus = () => pinRef.current?.focus();
  useEffect(() => {
    if (!access.busy) pinRef.current?.focus();
  }, [access.busy, selected]);
  const [pin, setPin] = useState("");
  useEffect(() => {
    setPin("");
  }, [access.busy, selected]);
  return { accounts, selected, select, pin, setPin, pinRef, focus };
}
