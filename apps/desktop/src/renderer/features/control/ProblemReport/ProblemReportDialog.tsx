import { useEffect, useRef, useState, type ClipboardEvent, type ChangeEvent } from "react";
import { Badge, Button, Dialog, Flex, Text, TextArea } from "@radix-ui/themes";
import type { IProblemReportAttachmentInput } from "@shopos/core";
import { call } from "../../../shared/api/api";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useToast } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { encodeBlobAttachment } from "./attachmentEncoding";
import { PROBLEM_REPORT_TEST_IDS as TEST_IDS } from "./constants";

export interface IProblemReportDialogProps {
  open: boolean;
  screen: string;
  onOpenChange: (open: boolean) => void;
}

export function ProblemReportDialog({ open, screen, onOpenChange }: IProblemReportDialogProps) {
  const labels = uiText.controlAdmin.problemReport;
  const placeholders = uiText.controlAdmin.placeholders;
  const toast = useToast();

  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<IProblemReportAttachmentInput | null>(null);
  const [voice, setVoice] = useState<IProblemReportAttachmentInput | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const releaseAudio = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  };

  useEffect(() => {
    if (!open) {
      releaseAudio();
      setError(null);
    }
  }, [open]);

  const handlePhotoFile = async (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    try {
      setPhoto(await encodeBlobAttachment(file, file.name || "photo.png"));
    } catch {
      setError(labels.micError);
    }
  };

  const handleFileChange = (changeEvent: ChangeEvent<HTMLInputElement>) => {
    const file = changeEvent.target.files?.[0];
    void handlePhotoFile(file);
    changeEvent.target.value = "";
  };

  const handlePaste = (pasteEvent: ClipboardEvent<HTMLDivElement>) => {
    const items = pasteEvent.clipboardData?.items;
    if (!items) return;
    const imageItem = Array.from(items).find((item) => item.type.startsWith("image/"));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (file) {
      pasteEvent.preventDefault();
      void handlePhotoFile(file);
    }
  };

  const handleStartRecording = async () => {
    setError(null);
    try {
      await call("reports.armMicrophone", {});
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (dataEvent) => {
        if (dataEvent.data.size > 0) chunksRef.current.push(dataEvent.data);
      };
      recorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setIsRecording(false);
        if (audioBlob.size > 0) {
          void encodeBlobAttachment(audioBlob, "voice.webm").then(setVoice);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (caughtError) {
      releaseAudio();
      setError(caughtError instanceof Error ? caughtError.message : labels.micError);
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await call("reports.create", {
        screen,
        text: text.trim() || undefined,
        photoData: photo ?? undefined,
        voiceRecording: voice ?? undefined,
      });
      setText("");
      setPhoto(null);
      setVoice(null);
      toast("success", labels.sentToast);
      onOpenChange(false);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        maxWidth="480px"
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
      >
        <Dialog.Title>{labels.title}</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="2">
          {labels.screenLabel}: {screen}
        </Dialog.Description>
        <DialogScrollBody>
          <Flex direction="column" gap="3" onPaste={handlePaste}>
            {error && (
              <StatusMessage role="danger" label={labels.title} testId={TEST_IDS.statusMessage}>
                {error}
              </StatusMessage>
            )}
            <Flex direction="column" gap="1">
              <Text as="label" size="2" weight="medium">
                {labels.noteLabel}
              </Text>
              <TextArea
                data-testid={TEST_IDS.textInput}
                placeholder={placeholders.reportNote}
                maxLength={1000}
                rows={4}
                value={text}
                onChange={(changeEvent) => setText(changeEvent.target.value)}
              />
            </Flex>

            <Flex direction="column" gap="2">
              <Text size="2" weight="medium">
                {labels.photoLabel}
              </Text>
              <Flex align="center" gap="2" wrap="wrap">
                <input
                  ref={fileInputRef}
                  data-testid={TEST_IDS.photoInput}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleFileChange}
                />
                <Button type="button" variant="soft" onClick={() => fileInputRef.current?.click()}>
                  {labels.pickPhoto}
                </Button>
                {photo && (
                  <>
                    <Badge color="green" data-testid={TEST_IDS.photoBadge}>
                      {labels.photoAttached}
                    </Badge>
                    <Button
                      type="button"
                      size="1"
                      variant="ghost"
                      color="gray"
                      data-testid={TEST_IDS.clearPhotoButton}
                      onClick={() => setPhoto(null)}
                    >
                      {labels.removePhoto}
                    </Button>
                  </>
                )}
              </Flex>
            </Flex>

            <Flex direction="column" gap="2">
              <Text size="2" weight="medium">
                {labels.voiceLabel}
              </Text>
              <Flex align="center" gap="2" wrap="wrap">
                {!isRecording ? (
                  <Button
                    type="button"
                    variant="soft"
                    data-testid={TEST_IDS.recordButton}
                    onClick={() => void handleStartRecording()}
                  >
                    {labels.recordVoice}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    color="red"
                    data-testid={TEST_IDS.stopButton}
                    onClick={handleStopRecording}
                  >
                    {labels.stopRecording}
                  </Button>
                )}
                {isRecording && <Badge color="red">{labels.recording}</Badge>}
                {voice && !isRecording && (
                  <>
                    <Badge color="green" data-testid={TEST_IDS.voiceBadge}>
                      {labels.voiceAttached}
                    </Badge>
                    <Button
                      type="button"
                      size="1"
                      variant="ghost"
                      color="gray"
                      data-testid={TEST_IDS.clearVoiceButton}
                      onClick={() => setVoice(null)}
                    >
                      {labels.removeVoice}
                    </Button>
                  </>
                )}
              </Flex>
            </Flex>
          </Flex>
        </DialogScrollBody>
        <Flex gap="2" justify="end" mt="3">
          <Button
            type="button"
            variant="soft"
            color="gray"
            data-testid={TEST_IDS.cancelButton}
            onClick={() => onOpenChange(false)}
          >
            {labels.cancel}
          </Button>
          <Button
            type="button"
            data-testid={TEST_IDS.submitButton}
            disabled={isSubmitting || isRecording}
            onClick={() => void handleSubmit()}
          >
            {labels.submit}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
