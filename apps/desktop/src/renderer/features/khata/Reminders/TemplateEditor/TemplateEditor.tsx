import { useEffect, useState } from "react";
import { Button, Callout, Dialog, Flex, Select, Text, TextArea } from "@radix-ui/themes";
import type { IMessageTemplateRecord } from "@shopos/core";
import { call, messageOf } from "../../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../../shared/components/StatusMessage";
import { useToast } from "../../../../shared/components/Toast";
import { uiText } from "../../../../shared/text/strings";
import { TEMPLATE_EDITOR_TEST_IDS as TEST_IDS } from "./constants";

export interface ITemplateEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (templates: IMessageTemplateRecord[]) => void;
}

export function TemplateEditor({ open, onOpenChange, onSaved }: ITemplateEditorProps) {
  const labels = uiText.khata.reminders.editor;
  const placeholders = uiText.khata.placeholders;
  const toast = useToast();

  const [templates, setTemplates] = useState<IMessageTemplateRecord[]>([]);
  const [selectedCode, setSelectedCode] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    void call("templates.list", {})
      .then((res) => {
        setTemplates(res.templates);
        const first = res.templates[0];
        if (first) {
          setSelectedCode(first.code);
          setBody(first.body);
        }
      })
      .catch((caughtError) => setError(messageOf(caughtError)));
  }, [open]);

  const selectedTemplate = templates.find((row) => row.code === selectedCode) ?? null;

  const handleSelect = (code: string) => {
    setSelectedCode(code);
    setError(null);
    const found = templates.find((row) => row.code === code);
    if (found) setBody(found.body);
  };

  const handleSave = async () => {
    if (!selectedTemplate) return;
    setError(null);
    setIsSaving(true);
    try {
      const updated = await call("templates.save", {
        code: selectedTemplate.code,
        kind: selectedTemplate.kind,
        language: selectedTemplate.language,
        body,
        isActive: selectedTemplate.isActive,
      });
      setTemplates(updated.templates);
      onSaved(updated.templates);
      toast("success", labels.savedToast);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content className={DIALOG_FIXED_ENDS_CLASS} data-testid={TEST_IDS.dialog}>
        <Dialog.Title>{labels.title}</Dialog.Title>

        <DialogScrollBody>
          <Flex direction="column" gap="3">
            {error && (
              <StatusMessage
                role="danger"
                label={uiText.status.error}
                testId={TEST_IDS.errorMessage}
              >
                {error}
              </StatusMessage>
            )}

            {templates.length > 0 && (
              <Select.Root value={selectedCode} onValueChange={handleSelect}>
                <Select.Trigger data-testid={TEST_IDS.selectTemplate} />
                <Select.Content>
                  {templates.map((tpl) => (
                    <Select.Item key={tpl.code} value={tpl.code}>
                      {tpl.code} ({tpl.kind} · {tpl.language.toUpperCase()})
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            )}

            <TextArea
              rows={5}
              data-testid={TEST_IDS.bodyInput}
              placeholder={placeholders.templateBody}
              value={body}
              onChange={(changeEvent) => setBody(changeEvent.target.value)}
            />

            <Callout.Root size="1" color="gray" data-testid={TEST_IDS.helpText}>
              <Callout.Text>
                <Text weight="bold">{labels.helpTitle}: </Text>
                {labels.helpText}
              </Callout.Text>
            </Callout.Root>
          </Flex>
        </DialogScrollBody>

        <Flex justify="end" gap="2" pt="3">
          <Button
            type="button"
            variant="soft"
            color="gray"
            data-testid={TEST_IDS.closeButton}
            onClick={() => onOpenChange(false)}
          >
            {labels.closeButton}
          </Button>
          <Button
            type="button"
            disabled={isSaving || !selectedTemplate}
            data-testid={TEST_IDS.saveButton}
            onClick={() => void handleSave()}
          >
            {labels.saveButton}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
