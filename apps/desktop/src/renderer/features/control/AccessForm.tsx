import { Button, Flex, Heading, Text, TextField } from "@radix-ui/themes";
import { uiText } from "../../shared/text/strings";
import { StatusMessage } from "../../shared/components/StatusMessage";
import { ACCESS_IDS as ids } from "./constants";
import type { useAccess } from "./useAccess";
const labels = uiText.access;
type Access = ReturnType<typeof useAccess>;

function Secret({ confirm, creating }: { confirm?: boolean; creating: boolean }) {
  const label = creating ? labels.choose : labels.pin;
  return (
    <Text as="label" size="2" weight="medium">
      {confirm ? labels.confirm : label}
      <TextField.Root
        mt="1"
        size="3"
        type="password"
        placeholder={labels.pinHint}
        name={confirm ? "confirm" : "pin"}
        data-testid={confirm ? ids.confirm : ids.pin}
        pattern="[0-9]{4,6}"
        inputMode="numeric"
        autoComplete="off"
        required
        maxLength={6}
      />
    </Text>
  );
}
function Identity({ access }: { access: Access }) {
  const { mode } = access;
  if (mode === "setup")
    return (
      <Text as="label" size="2" weight="medium">
        {labels.name}
        <TextField.Root
          mt="1"
          size="3"
          data-testid={ids.name}
          placeholder={labels.name}
          name="name"
          required
          maxLength={60}
          autoComplete="off"
        />
      </Text>
    );
  if (mode === "recover")
    return (
      <Text as="label" size="2" weight="medium">
        {labels.recovery}
        <TextField.Root
          mt="1"
          size="3"
          data-testid={ids.recovery}
          name="recovery"
          placeholder={labels.codeHint}
          required
          maxLength={32}
          autoComplete="off"
        />
      </Text>
    );
  return <Account state={access.state} />;
}
function Account({ state }: { state: Access["state"] }) {
  return (
    <Text as="label" size="2" weight="medium">
      {labels.account}
      <select
        className="access-account"
        name="account"
        required
        data-testid={ids.account}
        defaultValue={state?.user?.id}
      >
        {state?.accounts.map((account) => (
          <option value={account.id} key={account.id}>
            {account.name}
          </option>
        ))}
      </select>
    </Text>
  );
}
export function AccessForm({ access }: { access: Access }) {
  const { mode, busy, error } = access;
  const creating = mode === "setup" || mode === "recover";
  return (
    <form
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        form.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach((field) => {
          field.value = "";
        });
        void access.submit(data);
      }}
    >
      <Flex direction="column" gap="4">
        <Heading size="6">{labels.title[mode]}</Heading>
        <Text color="gray" size="2">
          {labels.note[mode]}
        </Text>
        <Identity access={access} />
        <Secret creating={creating} />
        {creating && <Secret creating confirm />}
        {error && (
          <StatusMessage role="danger" testId={ids.error} label={labels.error}>
            {error}
          </StatusMessage>
        )}
        <Button size="3" type="submit" data-testid={ids.submit} disabled={busy}>
          {busy ? labels.wait : labels.action[mode]}
        </Button>
        <RecoveryLink access={access} />
      </Flex>
    </form>
  );
}

function RecoveryLink({ access }: { access: Access }) {
  const { mode, busy } = access;
  return (
    <>
      {" "}
      {mode !== "setup" && (
        <Button
          type="button"
          disabled={busy}
          variant="ghost"
          data-testid={ids.forgot}
          onClick={access.toggle}
        >
          {mode === "recover" ? labels.back : labels.forgot}
        </Button>
      )}
    </>
  );
}
