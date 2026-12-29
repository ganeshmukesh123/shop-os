import { useState } from "react";
import { Dialog } from "@radix-ui/themes";
import { TINTING_SYSTEM_KEY, type IItem } from "@shopos/core";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { ChoiceList } from "../TintPicker/components/ChoiceList";
import { variantAsItem } from "../TintPicker/tintPick";
import { DeskFooterActions, DeskModeSelector } from "./DeskControls";
import { MachineAmountField } from "./MachineAmountField";
import { ShadeChooser } from "./ShadeChooser";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";
import type { ISelectedShade, ITintDeskProps } from "./types";
import { useTintDesk } from "./useTintDesk";

type DeskState = ReturnType<typeof useTintDesk>;

function formatShadeLineLabel(shade: ISelectedShade): string {
  const title = shade.name !== shade.code ? `${shade.code} — ${shade.name}` : shade.code;
  return `${shade.brandName} ${title} · ${uiText.bill.tintDesk.nonReturnableNote}`;
}

function tintOnlyVirtualItem(amountPaise: number): IItem {
  return {
    id: TINTING_SYSTEM_KEY,
    name: uiText.bill.tintDesk.tintingLineName,
    unit: "pcs",
    allowsDecimal: false,
    pricePaise: amountPaise,
    stockMilli: 0,
    active: true,
    needsCorrection: false,
  };
}

function canSubmitDesk(desk: DeskState): boolean {
  if (desk.mode === "plain") {
    return desk.selectedPack !== null;
  }
  const hasPackIfNeeded = desk.mode === "tint_only" || desk.selectedPack !== null;
  const hasValidAmount = desk.amountPaise !== null && desk.amountPaise > 0;
  return desk.selectedShade !== null && hasValidAmount && hasPackIfNeeded;
}

function submitDeskChoice(desk: DeskState, props: ITintDeskProps): void {
  if (desk.mode === "plain" && desk.selectedPack) {
    props.onAddPlain?.(variantAsItem(desk.selectedPack));
    return;
  }
  const shade = desk.selectedShade!;
  const amountPaise = desk.amountPaise!;
  const item =
    desk.mode === "tint_only"
      ? tintOnlyVirtualItem(amountPaise)
      : variantAsItem(desk.selectedPack!);
  props.onAddTinted(item, {
    machineTint: { shadeId: shade.id },
    ratePaise: amountPaise,
    label: formatShadeLineLabel(shade),
  });
}

function TintedFields(props: { desk: DeskState; triedSubmit: boolean }) {
  const { desk } = props;
  return (
    <>
      <ShadeChooser
        brands={desk.brands}
        defaultBrandId={desk.familyBrandId}
        isBrandReady={!desk.isFamilyLoading}
        selectedShade={desk.selectedShade}
        onSelect={desk.selectShade}
      />
      <MachineAmountField
        value={desk.amountText}
        isTintOnly={desk.mode === "tint_only"}
        lastPrice={desk.lastPrice}
        plainCanPricePaise={desk.plainPricePaise}
        amountPaise={desk.amountPaise}
        isBelowPlainPrice={desk.isBelowPlainPrice}
        showError={props.triedSubmit}
        onChange={desk.changeAmount}
      />
    </>
  );
}

function DeskBody(props: { desk: DeskState; hasFamily: boolean; triedSubmit: boolean }) {
  const { desk } = props;
  const text = uiText.bill.tintDesk;
  return (
    <DialogScrollBody gap="4">
      {desk.loadError && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
          {desk.loadError}
        </StatusMessage>
      )}
      {props.hasFamily && <DeskModeSelector mode={desk.mode} onChange={desk.changeMode} />}
      {desk.mode !== "tint_only" && desk.packs.length > 0 && (
        <ChoiceList
          label={text.packsLabel}
          choices={desk.packs.map((pack) => ({ id: pack.id, label: pack.displayName }))}
          value={desk.selectedPack?.id ?? ""}
          onChoose={desk.setPackId}
        />
      )}
      {desk.mode !== "plain" && <TintedFields desk={desk} triedSubmit={props.triedSubmit} />}
    </DialogScrollBody>
  );
}

/** Machine-tinted paint counter desk: Plain can, Tinted can, or Tint only (spec 020 M3). */
export function TintDesk(props: ITintDeskProps) {
  const text = uiText.bill.tintDesk;
  const desk = useTintDesk(props.familyId, props.initialMode);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const isReady = canSubmitDesk(desk);
  const handleSubmit = () => {
    setTriedSubmit(true);
    if (isReady) {
      submitDeskChoice(desk, props);
    }
  };
  const dialogTitle = props.title
    ? fillText(text.title, { product: props.title })
    : text.tintOnlyTitle;

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <Dialog.Content
        data-testid={TEST_IDS.dialog}
        className={DIALOG_FIXED_ENDS_CLASS}
        maxWidth="640px"
      >
        <Dialog.Title>{dialogTitle}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <DeskBody desk={desk} hasFamily={Boolean(props.familyId)} triedSubmit={triedSubmit} />
        <DeskFooterActions
          canSubmit={isReady}
          onClose={props.onClose}
          onOpenFormula={props.familyId ? props.onOpenFormula : undefined}
          onSubmit={handleSubmit}
        />
      </Dialog.Content>
    </Dialog.Root>
  );
}
