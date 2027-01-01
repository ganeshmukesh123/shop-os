import { useId } from "react";
import { Flex, Text, TextField } from "@radix-ui/themes";
import { formatRupees, type IMachineLastPrice } from "@shopos/core";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { invalidFieldProps } from "../../../shared/forms/invalidFieldProps";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";

interface IMachineAmountFieldProps {
  value: string;
  isTintOnly: boolean;
  lastPrice: IMachineLastPrice | null;
  plainCanPricePaise: number | null;
  amountPaise: number | null;
  isBelowPlainPrice: boolean;
  showError: boolean;
  onChange: (nextValue: string) => void;
}

function AmountFeedback(props: {
  errorId: string;
  isInvalid: boolean;
  lastPrice: IMachineLastPrice | null;
  plainCanPricePaise: number | null;
  amountPaise: number | null;
  isBelowPlainPrice: boolean;
}) {
  const text = uiText.bill.tintDesk;
  const showBelowPlain =
    props.isBelowPlainPrice && props.plainCanPricePaise !== null && props.amountPaise !== null;
  return (
    <>
      {props.lastPrice && (
        <Text data-testid={TEST_IDS.lastPriceHint} size="2" color="gray">
          {fillText(text.lastPriceHint, {
            amount: formatRupees(props.lastPrice.amountPaise),
            date: props.lastPrice.billDate,
          })}
        </Text>
      )}
      {props.isInvalid && (
        <Text id={props.errorId} data-testid={TEST_IDS.amountError} size="2" color="red">
          {text.amountRequired}
        </Text>
      )}
      {showBelowPlain && (
        <StatusMessage
          testId={TEST_IDS.belowPlainWarning}
          role="warning"
          label={text.belowPlainLabel}
        >
          {fillText(text.belowPlainWarning, {
            plainPrice: formatRupees(props.plainCanPricePaise!),
            amount: formatRupees(props.amountPaise!),
          })}
        </StatusMessage>
      )}
    </>
  );
}

/** Machine-quoted rupee amount input with last-price hint and non-blocking below-plain warning. */
export function MachineAmountField(props: IMachineAmountFieldProps) {
  const inputId = useId();
  const errorId = useId();
  const text = uiText.bill.tintDesk;
  const isInvalid = props.showError && (props.amountPaise === null || props.amountPaise <= 0);
  const labelText = props.isTintOnly ? text.tintOnlyAmountLabel : text.amountLabel;

  return (
    <Flex direction="column" gap="2">
      <Text as="label" htmlFor={inputId} size="2" weight="medium">
        {labelText}
      </Text>
      <TextField.Root
        id={inputId}
        data-testid={TEST_IDS.amountInput}
        size="3"
        inputMode="decimal"
        placeholder={text.amountPlaceholder}
        value={props.value}
        {...invalidFieldProps(isInvalid, errorId)}
        onChange={(changeEvent) => props.onChange(changeEvent.target.value)}
      />
      <AmountFeedback
        errorId={errorId}
        isInvalid={isInvalid}
        lastPrice={props.lastPrice}
        plainCanPricePaise={props.plainCanPricePaise}
        amountPaise={props.amountPaise}
        isBelowPlainPrice={props.isBelowPlainPrice}
      />
    </Flex>
  );
}
