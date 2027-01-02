import type { IProblemReportAttachmentInput } from "@shopos/core";

function bytesToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const step = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += step) {
    const slice = bytes.subarray(offset, offset + step);
    chunks.push(String.fromCharCode(...slice));
  }
  return btoa(chunks.join(""));
}

export async function encodeBlobAttachment(
  blob: Blob,
  fileName?: string,
): Promise<IProblemReportAttachmentInput> {
  const buffer =
    typeof blob.arrayBuffer === "function"
      ? await blob.arrayBuffer()
      : await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error ?? new Error("Read failed"));
          reader.readAsArrayBuffer(blob);
        });
  return {
    bytesBase64: bytesToBase64(new Uint8Array(buffer)),
    mimeType: blob.type || undefined,
    fileName,
  };
}
