import { useCallback, useEffect, useState } from "react";
import { Button, Card, Flex, Heading, Select, Table, Text, TextField } from "@radix-ui/themes";
import {
  cashVariance,
  countTotal,
  formatRupees,
  type ICashEntry,
  type ICashSession,
} from "@shopos/core";
import { ApiError, call, messageOf } from "../../../shared/api/api";
import { StatusBadge } from "../../../shared/components/StatusBadge";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { parseRupeesToPaise } from "../discountInputs";
import { CASH_SESSION_TEST_IDS as TEST_IDS } from "./constants";

interface ICashCurrentState {
  session: ICashSession;
  expectedPaise: number;
  entries: ICashEntry[];
  denominationsPaise: number[];
}

export function CashSession({ onChanged }: { onChanged?: () => void }) {
  const text = uiText.controlAdmin.cash;
  const placeholders = uiText.controlAdmin.placeholders;
  const toast = useToast();
  const [current, setCurrent] = useState<ICashCurrentState | null>(null);
  const [floatText, setFloatText] = useState("0");
  const [outKind, setOutKind] = useState<"expense" | "drop">("expense");
  const [outAmount, setOutAmount] = useState("");
  const [outNote, setOutNote] = useState("");
  const [inAmount, setInAmount] = useState("");
  const [inNote, setInNote] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [varianceReason, setVarianceReason] = useState("");
  const [errorText, setErrorText] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    setErrorText("");
    try {
      setCurrent(await call("cash.current", {}));
    } catch (caughtError) {
      if (caughtError instanceof ApiError && caughtError.code === "NO_OPEN_SESSION") {
        setCurrent(null);
      } else {
        setErrorText(messageOf(caughtError));
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function openDrawer() {
    setErrorText("");
    setIsBusy(true);
    try {
      const openingFloatPaise = parseRupeesToPaise(floatText) ?? 0;
      await call("cash.open", { openingFloatPaise });
      toast("success", text.openedToast);
      await load();
      onChanged?.();
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  }

  async function recordOut() {
    setErrorText("");
    setIsBusy(true);
    try {
      const amountPaise = parseRupeesToPaise(outAmount) ?? 0;
      await call("cash.out", { kind: outKind, amountPaise, note: outNote });
      setOutAmount("");
      setOutNote("");
      await load();
      onChanged?.();
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  }

  async function recordIn() {
    setErrorText("");
    setIsBusy(true);
    try {
      const amountPaise = parseRupeesToPaise(inAmount) ?? 0;
      await call("cash.in", { amountPaise, note: inNote });
      setInAmount("");
      setInNote("");
      await load();
      onChanged?.();
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  }

  async function changeCountState(command: "cash.startCount" | "cash.cancelCount") {
    setErrorText("");
    setIsBusy(true);
    try {
      await call(command, {});
      if (command === "cash.startCount") {
        setCounts({});
        setVarianceReason("");
      }
      await load();
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  }

  async function closeDrawer() {
    setErrorText("");
    setIsBusy(true);
    try {
      const result = await call("cash.close", {
        denominations: counts,
        ...(varianceReason.trim() ? { varianceReason } : {}),
      });
      toast("success", result.alerted ? text.varianceAlert : text.closedToast);
      setCounts({});
      setVarianceReason("");
      await load();
      onChanged?.();
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    } finally {
      setIsBusy(false);
    }
  }

  const countedPaise = current?.session.status === "counting" ? countTotal(counts) : 0;
  const variancePaise =
    current?.session.status === "counting" ? cashVariance(current.expectedPaise, countedPaise) : 0;

  return (
    <Flex direction="column" gap="3" data-testid={TEST_IDS.section}>
      <Heading size="4">{text.title}</Heading>
      {errorText && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
          {errorText}
        </StatusMessage>
      )}
      {!current ? (
        <Card>
          <Flex gap="3" align="end" wrap="wrap">
            <Text as="label" size="2" weight="medium">
              {text.openingFloat}
              <TextField.Root
                mt="1"
                inputMode="decimal"
                placeholder={placeholders.cashFloat}
                data-testid={TEST_IDS.floatInput}
                value={floatText}
                onChange={(changeEvent) => setFloatText(changeEvent.target.value)}
              />
            </Text>
            <Button
              data-testid={TEST_IDS.openButton}
              disabled={isBusy}
              onClick={() => void openDrawer()}
            >
              {text.openButton}
            </Button>
          </Flex>
        </Card>
      ) : (
        <Flex direction="column" gap="3">
          <Flex justify="between" align="center" wrap="wrap" gap="2">
            <Flex gap="2" align="center">
              <StatusBadge
                role={current.session.status === "counting" ? "warning" : "success"}
                label={current.session.status}
              />
              <Text size="3" weight="bold" data-testid={TEST_IDS.expectedText}>
                {text.expectedCash}: {formatRupees(current.expectedPaise)}
              </Text>
            </Flex>
            {current.session.status === "open" ? (
              <Button
                data-testid={TEST_IDS.startCountButton}
                disabled={isBusy}
                onClick={() => void changeCountState("cash.startCount")}
              >
                {text.startCount}
              </Button>
            ) : (
              <Button
                variant="soft"
                color="gray"
                data-testid={TEST_IDS.cancelCountButton}
                disabled={isBusy}
                onClick={() => void changeCountState("cash.cancelCount")}
              >
                {text.cancelCount}
              </Button>
            )}
          </Flex>

          {current.session.status === "open" ? (
            <Flex gap="3" wrap="wrap">
              <Card>
                <Flex direction="column" gap="2">
                  <Heading size="3">{text.cashOutTitle}</Heading>
                  <Select.Root
                    value={outKind}
                    onValueChange={(nextKind) => setOutKind(nextKind as "expense" | "drop")}
                  >
                    <Select.Trigger
                      data-testid={TEST_IDS.outKindSelect}
                      aria-label={text.cashOutTitle}
                    />
                    <Select.Content>
                      <Select.Item value="expense">{text.expense}</Select.Item>
                      <Select.Item value="drop">{text.drop}</Select.Item>
                    </Select.Content>
                  </Select.Root>
                  <TextField.Root
                    inputMode="decimal"
                    placeholder={placeholders.cashAmount}
                    data-testid={TEST_IDS.outAmountInput}
                    value={outAmount}
                    onChange={(changeEvent) => setOutAmount(changeEvent.target.value)}
                  />
                  <TextField.Root
                    placeholder={placeholders.cashNote}
                    data-testid={TEST_IDS.outNoteInput}
                    value={outNote}
                    onChange={(changeEvent) => setOutNote(changeEvent.target.value)}
                  />
                  <Button
                    variant="soft"
                    data-testid={TEST_IDS.outButton}
                    disabled={isBusy}
                    onClick={() => void recordOut()}
                  >
                    {text.recordOut}
                  </Button>
                </Flex>
              </Card>
              <Card>
                <Flex direction="column" gap="2">
                  <Heading size="3">{text.cashInTitle}</Heading>
                  <TextField.Root
                    inputMode="decimal"
                    placeholder={placeholders.cashAmount}
                    data-testid={TEST_IDS.inAmountInput}
                    value={inAmount}
                    onChange={(changeEvent) => setInAmount(changeEvent.target.value)}
                  />
                  <TextField.Root
                    placeholder={placeholders.cashNote}
                    data-testid={TEST_IDS.inNoteInput}
                    value={inNote}
                    onChange={(changeEvent) => setInNote(changeEvent.target.value)}
                  />
                  <Button
                    variant="soft"
                    data-testid={TEST_IDS.inButton}
                    disabled={isBusy}
                    onClick={() => void recordIn()}
                  >
                    {text.recordIn}
                  </Button>
                </Flex>
              </Card>
            </Flex>
          ) : (
            <Card>
              <Flex direction="column" gap="3">
                <Table.Root size="1" variant="surface">
                  <Table.Body>
                    {current.denominationsPaise.map((denomPaise) => {
                      const key = String(denomPaise);
                      const count = counts[key] ?? 0;
                      return (
                        <Table.Row key={key}>
                          <Table.RowHeaderCell>{formatRupees(denomPaise)}</Table.RowHeaderCell>
                          <Table.Cell>
                            <TextField.Root
                              size="1"
                              inputMode="numeric"
                              aria-label={`${formatRupees(denomPaise)} count`}
                              placeholder={placeholders.denomCount}
                              data-testid={TEST_IDS.denomInput}
                              value={count > 0 ? String(count) : ""}
                              onChange={(changeEvent) => {
                                const digits = changeEvent.target.value.replace(/\D/g, "");
                                const parsed = digits === "" ? 0 : Number.parseInt(digits, 10);
                                setCounts((prev) => ({ ...prev, [key]: parsed }));
                              }}
                            />
                          </Table.Cell>
                          <Table.Cell>{formatRupees(denomPaise * count)}</Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Root>
                <Flex gap="4" wrap="wrap">
                  <Text size="3" weight="bold" data-testid={TEST_IDS.countedTotalText}>
                    {text.countedTotal}: {formatRupees(countedPaise)}
                  </Text>
                  <Text size="3" weight="bold" data-testid={TEST_IDS.varianceText}>
                    {text.variance}: {formatRupees(variancePaise)}
                  </Text>
                </Flex>
                {variancePaise !== 0 && (
                  <Text as="label" size="2" weight="medium">
                    {text.varianceReason}
                    <TextField.Root
                      mt="1"
                      placeholder={placeholders.varianceReason}
                      data-testid={TEST_IDS.varianceReasonInput}
                      value={varianceReason}
                      onChange={(changeEvent) => setVarianceReason(changeEvent.target.value)}
                    />
                  </Text>
                )}
                <Flex>
                  <Button
                    data-testid={TEST_IDS.closeButton}
                    disabled={isBusy}
                    onClick={() => void closeDrawer()}
                  >
                    {text.closeDrawer}
                  </Button>
                </Flex>
              </Flex>
            </Card>
          )}
        </Flex>
      )}
    </Flex>
  );
}
