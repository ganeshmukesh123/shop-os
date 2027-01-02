import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Flex, Heading } from "@radix-ui/themes";
import type { IItemSearchRow, IItem } from "@shopos/core";
import { LAYOUT } from "../../../shared/constants/layout";
import { uiText } from "../../../shared/text/strings";
import { call } from "../../../shared/api/api";
import { loadDraftForm, type IBillForm } from "../billForm";
import { useDraftAutosave } from "../hooks/useDraftAutosave";
import { useBillForm } from "./hooks/useBillForm";
import { useBillSave } from "./hooks/useBillSave";
import { RepeatShades } from "../RepeatShades";
import { FamilyPicker } from "./components/FamilyPicker";
import { useBarcodeEntry } from "./hooks/useBarcodeEntry";
import { useItemSearch } from "./hooks/useItemSearch";
import { useLineConversions } from "./hooks/useLineConversions";
import { useQuantityFocus } from "./hooks/useQuantityFocus";
import { ApprovalPrompt } from "../../control/ApprovalPrompt";
import { BillView } from "../BillView";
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
  const searchRef = useRef<HTMLInputElement>(null);
  const { rememberLineToFocus, onQtyFieldRef } = useQuantityFocus();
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
  } = useBillForm(rememberLineToFocus);
  useLineConversions(form.draft.lines, patchLine);
  const roundedTotal = useRoundedTotal(evaluation.grandTotalPaise);
  const {
    saved,
    isSaving,
    save,
    startNewBill,
    pendingApproval,
    approveAndRetry,
    rejectApproval,
    cancelApproval,
  } = useBillSave(form, evaluation, resetForm);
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
    },
    [addItem, clearSearch],
  );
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

  return (
    <Flex direction="column" gap="3" maxWidth={LAYOUT.pageWide}>
      <Flex justify="between" align="center">
        <Heading data-testid={TEST_IDS.titleHeading} size="6">
          {uiText.bill.title}
        </Heading>
        <Button
          data-testid={TEST_IDS.tintOnlyButton}
          type="button"
          variant="soft"
          onClick={() => setIsTintOnlyOpen(true)}
        >
          {uiText.bill.tintDesk.tintOnlyButton}
        </Button>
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
        <ApprovalPrompt
          requirement={pendingApproval}
          onApproved={approveAndRetry}
          onRejected={rejectApproval}
          onCancel={cancelApproval}
        />
      )}
    </Flex>
  );
}
