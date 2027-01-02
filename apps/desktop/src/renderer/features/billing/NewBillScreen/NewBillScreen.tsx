import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Flex, Heading } from "@radix-ui/themes";
import type { IDraftLine, IItem, IItemSearchRow } from "@shopos/core";
import { LAYOUT } from "../../../shared/constants/layout";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { call } from "../../../shared/api/api";
import { loadDraftForm, type IBillForm } from "../billForm";
import { useDraftAutosave } from "../hooks/useDraftAutosave";
import { useBillForm } from "./hooks/useBillForm";
import { useBillPricing } from "./hooks/useBillPricing";
import { useBillSave } from "./hooks/useBillSave";
import { useCounterShortcuts } from "./hooks/useCounterShortcuts";
import { useHeldBills } from "./hooks/useHeldBills";
import { RepeatShades } from "../RepeatShades";
import { FamilyPicker } from "./components/FamilyPicker";
import { useBarcodeEntry } from "./hooks/useBarcodeEntry";
import { useItemSearch } from "./hooks/useItemSearch";
import { useLineConversions } from "./hooks/useLineConversions";
import { useQuantityFocus } from "./hooks/useQuantityFocus";
import { BillingApprovalPrompt } from "../ApprovalPrompt";
import { BillView } from "../BillView";
import { CustomerPicker, type IPickedCustomer } from "../CustomerPicker";
import { HeldBillsDialog } from "../HeldBills";
import { ShortcutHelp } from "../ShortcutHelp";
import type { BillingShortcutId } from "../shortcuts";
import { BillLinesTable } from "./components/BillLinesTable";
import { BillSearchBox } from "./components/BillSearchBox";
import { BillSummaryPanel } from "./components/BillSummaryPanel";
import { RecoverDraftDialog } from "./components/RecoverDraftDialog";
import { useRoundedTotal } from "../RoundOffLine/useRoundedTotal";
import { BarcodeChooser } from "../BarcodeChooser";
import { TintDesk } from "../TintDesk";
import { NEW_BILL_SCREEN_TEST_IDS as TEST_IDS } from "./constants";

export function NewBillScreen() {
  const [ready, setReady] = useState(false);
  const [recover, setRecover] = useState<IBillForm | null>(null);
  const [gridFamily, setGridFamily] = useState<IItemSearchRow | null>(null);
  const [isTintOnlyOpen, setIsTintOnlyOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [selectedLineKey, setSelectedLineKey] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const { onQtyFieldRef } = useQuantityFocus();
  const focusSearch = useCallback(() => {
    window.setTimeout(() => searchRef.current?.focus(), 0);
  }, []);
  const {
    form,
    evaluation,
    replaceForm,
    resetForm,
    updateForm,
    updateDraft,
    patchLine,
    removeLine,
    addItem,
    addTintedItem,
  } = useBillForm(focusSearch);
  useLineConversions(form.draft.lines, patchLine);

  const applyPricing = useCallback(
    (tierCode: string, patches: ReadonlyArray<{ key: string; patch: Partial<IDraftLine> }>) => {
      if (patches.length > 0) {
        patches.forEach(({ key, patch }) => patchLine(key, patch));
      }
      if (tierCode !== (form.tierCode ?? "retail")) {
        updateForm({ tierCode });
      }
    },
    [form.tierCode, patchLine, updateForm],
  );
  useBillPricing(form, applyPricing);

  const {
    heldBills,
    isRecallOpen,
    setIsRecallOpen,
    openRecallDialog,
    holdCurrentBill,
    recallHeldBill,
  } = useHeldBills(form, replaceForm, resetForm);

  const revertBelowCostLine = useCallback(
    (lineKey: string) => {
      patchLine(lineKey, { isManualPrice: false });
    },
    [patchLine],
  );

  const roundedTotal = useRoundedTotal(evaluation.grandTotalPaise);
  const {
    saved,
    isSaving,
    save,
    startNewBill,
    pendingApproval,
    approveAndRetry,
    rejectApproval,
    timeoutApproval,
    cancelApproval,
  } = useBillSave(form, evaluation, resetForm, revertBelowCostLine);
  const { query, matches, highlightedIndex, setQuery, setHighlightedIndex, clearSearch } =
    useItemSearch();

  useEffect(() => {
    loadDraftForm()
      .then((savedForm) => savedForm && setRecover(savedForm))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useDraftAutosave(form, ready && !saved && !recover);

  useEffect(() => {
    if (!saved && ready) searchRef.current?.focus();
  }, [saved, ready]);

  const addItemAndClearSearch = useCallback(
    (item: IItem) => {
      addItem(item);
      clearSearch();
      focusSearch();
    },
    [addItem, clearSearch, focusSearch],
  );

  const handleSelectCustomer = useCallback(
    (customer: IPickedCustomer | null) => {
      if (!customer) {
        updateForm({
          partyId: null,
          partyName: "",
          tierCode: "retail",
          customerName: "",
        });
        focusSearch();
        return;
      }
      updateForm({
        partyId: customer.id,
        partyName: customer.name,
        customerName: customer.name,
        tierCode: customer.tierCode ?? null,
      });
      focusSearch();
    },
    [focusSearch, updateForm],
  );

  const handleShortcut = useCallback(
    (shortcut: BillingShortcutId) => {
      if (shortcut === "help") setIsShortcutsOpen((wasOpen) => !wasOpen);
      if (shortcut === "customer") setIsCustomerOpen(true);
      if (shortcut === "holdBill") void holdCurrentBill();
      if (shortcut === "recallBill") openRecallDialog();
      if (shortcut === "newBill") {
        if (form.draft.lines.length === 0) {
          resetForm();
          focusSearch();
        } else {
          void holdCurrentBill().then((didHold) => didHold && focusSearch());
        }
      }
      if (shortcut === "saveAndPrint" || shortcut === "saveOnly") {
        if (evaluation.valid) void save();
      }
      if (shortcut === "switchBatch") {
        const targetLine =
          form.draft.lines.find(
            (line) => line.key === selectedLineKey && (line.batches?.length ?? 0) > 1,
          ) ?? [...form.draft.lines].reverse().find((line) => (line.batches?.length ?? 0) > 1);
        if (targetLine && targetLine.batches && targetLine.batches.length > 1) {
          const currentIndex = targetLine.batches.findIndex(
            (batch) => batch.id === targetLine.batchId,
          );
          const nextBatch = targetLine.batches[(currentIndex + 1) % targetLine.batches.length]!;
          patchLine(targetLine.key, { batchId: nextBatch.id });
        }
      }
      if (shortcut === "escape") {
        if (isShortcutsOpen) setIsShortcutsOpen(false);
        else if (isCustomerOpen) setIsCustomerOpen(false);
        else if (isRecallOpen) setIsRecallOpen(false);
        else if (gridFamily) setGridFamily(null);
        else if (isTintOnlyOpen) setIsTintOnlyOpen(false);
      }
    },
    [
      evaluation.valid,
      focusSearch,
      form.draft.lines,
      gridFamily,
      holdCurrentBill,
      isCustomerOpen,
      isRecallOpen,
      isShortcutsOpen,
      isTintOnlyOpen,
      openRecallDialog,
      patchLine,
      resetForm,
      save,
      selectedLineKey,
    ],
  );
  useCounterShortcuts({ enabled: !saved && ready, onShortcut: handleShortcut });

  // A base paint opens TintDesk even with one pack; other variants add directly, families open grid
  const chooseRow = (row: IItemSearchRow) => {
    const isBasePaint = row.familyKind === "base_paint";
    if (isBasePaint) {
      const familyId = row.kind === "variant" && row.item?.familyId ? row.item.familyId : row.id;
      setGridFamily({ ...row, id: familyId });
      return;
    }
    if (row.item) {
      addItemAndClearSearch(row.item);
      return;
    }
    setGridFamily(row);
  };
  const barcode = useBarcodeEntry(addItemAndClearSearch);
  const highlightedRow = matches[highlightedIndex];

  if (saved) {
    return (
      <BillView
        bill={saved.bill}
        lines={saved.lines}
        negativeStockItems={saved.negativeStockItems}
        onNew={startNewBill}
      />
    );
  }

  const toolbarText = uiText.advancedBilling.toolbar;
  const activeTierCode = (form.tierCode ?? "retail") as keyof typeof toolbarText.tiers;
  const tierLabel = toolbarText.tiers[activeTierCode] ?? form.tierCode ?? toolbarText.tiers.retail;

  return (
    <Flex direction="column" gap="3" maxWidth={LAYOUT.pageWide}>
      <Flex justify="between" align="center" wrap="wrap" gap="2">
        <Flex align="center" gap="2">
          <Heading data-testid={TEST_IDS.titleHeading} size="6">
            {uiText.bill.title}
          </Heading>
          <Badge data-testid={TEST_IDS.tierBadge} variant="soft" color="blue">
            {tierLabel}
          </Badge>
        </Flex>
        <Flex gap="2" wrap="wrap">
          <Button
            data-testid={TEST_IDS.customerButton}
            type="button"
            variant="soft"
            onClick={() => setIsCustomerOpen(true)}
          >
            {form.partyName
              ? fillText(toolbarText.customerSelected, { name: form.partyName, tier: tierLabel })
              : toolbarText.customerButton}
          </Button>
          <Button
            data-testid={TEST_IDS.holdButton}
            type="button"
            variant="soft"
            color="gray"
            disabled={form.draft.lines.length === 0}
            onClick={() => void holdCurrentBill()}
          >
            {toolbarText.holdButton}
          </Button>
          <Button
            data-testid={TEST_IDS.recallButton}
            type="button"
            variant="soft"
            color="gray"
            onClick={openRecallDialog}
          >
            {fillText(toolbarText.recallButton, { count: heldBills.length })}
          </Button>
          <Button
            data-testid={TEST_IDS.tintOnlyButton}
            type="button"
            variant="soft"
            onClick={() => setIsTintOnlyOpen(true)}
          >
            {uiText.bill.tintDesk.tintOnlyButton}
          </Button>
          <Button
            data-testid={TEST_IDS.shortcutsButton}
            type="button"
            variant="ghost"
            color="gray"
            onClick={() => setIsShortcutsOpen(true)}
          >
            {toolbarText.shortcutsButton}
          </Button>
        </Flex>
      </Flex>

      <BillSearchBox
        ref={searchRef}
        query={query}
        matches={matches}
        highlightedIndex={highlightedIndex}
        onQueryChange={setQuery}
        onHighlightChange={setHighlightedIndex}
        onChoose={chooseRow}
        onEnterCode={(code) =>
          void barcode.enterCode(code, () => highlightedRow && chooseRow(highlightedRow))
        }
      />
      <RepeatShades customerName={form.customerName} onAdd={addTintedItem} />

      <BillLinesTable
        lines={form.draft.lines}
        results={evaluation.lines}
        onLineChange={patchLine}
        onLineRemove={removeLine}
        onEnterQty={() => searchRef.current?.focus()}
        onQtyFieldRef={onQtyFieldRef}
        onSelectLine={setSelectedLineKey}
      />

      <BillSummaryPanel
        form={form}
        evaluation={evaluation}
        roundedTotal={roundedTotal}
        isSaving={isSaving}
        onFormChange={updateForm}
        onDraftChange={updateDraft}
        onClear={resetForm}
        onSave={() => void save()}
      />

      <ShortcutHelp open={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      <CustomerPicker
        open={isCustomerOpen}
        selectedPartyId={form.partyId}
        onSelect={handleSelectCustomer}
        onClose={() => setIsCustomerOpen(false)}
      />
      <HeldBillsDialog
        open={isRecallOpen}
        heldBills={heldBills}
        onRecall={(id) => void recallHeldBill(id)}
        onClose={() => setIsRecallOpen(false)}
      />

      {barcode.choice && (
        <BarcodeChooser
          code={barcode.choice.code}
          items={barcode.choice.items}
          onClose={barcode.closeChoice}
          onChoose={(item) => {
            barcode.closeChoice();
            addItemAndClearSearch(item);
          }}
        />
      )}
      {gridFamily && (
        <FamilyPicker
          row={gridFamily}
          customerName={form.customerName}
          onClose={() => setGridFamily(null)}
          onPickItem={(item) => {
            setGridFamily(null);
            addItemAndClearSearch(item);
          }}
          onPickTinted={(item, pick) => {
            setGridFamily(null);
            addTintedItem(item, pick);
            clearSearch();
            focusSearch();
          }}
        />
      )}

      {isTintOnlyOpen && (
        <TintDesk
          initialMode="tint_only"
          onClose={() => setIsTintOnlyOpen(false)}
          onAddTinted={(item, pick) => {
            setIsTintOnlyOpen(false);
            addTintedItem(item, pick);
            clearSearch();
            focusSearch();
          }}
        />
      )}

      {recover && (
        <RecoverDraftDialog
          draftForm={recover}
          onDiscard={() => {
            setRecover(null);
            void call("bills.draft.save", { payload: null });
          }}
          onContinue={() => {
            replaceForm({ ...recover, clientBillId: recover.clientBillId ?? crypto.randomUUID() });
            setRecover(null);
          }}
        />
      )}

      {pendingApproval && (
        <BillingApprovalPrompt
          requirement={pendingApproval}
          onApproved={approveAndRetry}
          onRejected={rejectApproval}
          onTimeout={timeoutApproval}
          onCancel={cancelApproval}
        />
      )}
    </Flex>
  );
}
