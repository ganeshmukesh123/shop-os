import { fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IProblemReport } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { ProblemReportButton } from "./ProblemReportButton";
import { ProblemReportsList } from "./ProblemReportsList";
import { PROBLEM_REPORT_TEST_IDS as TEST_IDS } from "./constants";

const SAMPLE_REPORT: IProblemReport = {
  id: "report-1",
  screen: "bill",
  userId: "user-1",
  userName: "Rajesh",
  text: "Printer skipped a line",
  photoPath: "/tmp/reports/report-1/photo.png",
  voicePath: "/tmp/reports/report-1/voice.webm",
  status: "new",
  createdAt: 1_750_000_000_000,
  updatedAt: 1_750_000_000_000,
};

describe("ProblemReportButton & Dialog", () => {
  it("submits text, photo, and voice recording with the current screen name", async () => {
    const createCalls: unknown[] = [];
    let armCount = 0;
    installFakeShopos({
      "reports.armMicrophone": () => {
        armCount += 1;
        return { armedUntilMs: Date.now() + 120_000 };
      },
      "reports.create": (input) => {
        createCalls.push(input);
        return { report: SAMPLE_REPORT };
      },
    });

    const stopTrack = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: stopTrack }] })),
      },
    });

    class FakeMediaRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["voice-bytes"], { type: "audio/webm" }) });
        this.onstop?.();
      }
    }
    const previousMediaRecorder = globalThis.MediaRecorder;
    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      writable: true,
      value: FakeMediaRecorder,
    });

    try {
      renderWithTheme(
        <ToastProvider>
          <ProblemReportButton screen="items" />
        </ToastProvider>,
      );

      await userEvent.click(screen.getByTestId(TEST_IDS.openButton));
      await userEvent.type(screen.getByTestId(TEST_IDS.textInput), "Barcode not found");

      const photoInput = screen.getByTestId(TEST_IDS.photoInput) as HTMLInputElement;
      const photoFile = new File(["png-content"], "screen.png", { type: "image/png" });
      fireEvent.change(photoInput, { target: { files: [photoFile] } });
      await screen.findByTestId(TEST_IDS.photoBadge);

      await userEvent.click(screen.getByTestId(TEST_IDS.recordButton));
      await userEvent.click(screen.getByTestId(TEST_IDS.stopButton));
      await screen.findByTestId(TEST_IDS.voiceBadge);

      await userEvent.click(screen.getByTestId(TEST_IDS.submitButton));

      await waitFor(() => expect(createCalls).toHaveLength(1));
      expect(armCount).toBe(1);
      expect(stopTrack).toHaveBeenCalled();
      expect(createCalls[0]).toEqual(
        expect.objectContaining({
          screen: "items",
          text: "Barcode not found",
          photoData: expect.objectContaining({ fileName: "screen.png" }),
          voiceRecording: expect.objectContaining({ fileName: "voice.webm" }),
        }),
      );
    } finally {
      Object.defineProperty(globalThis, "MediaRecorder", {
        configurable: true,
        writable: true,
        value: previousMediaRecorder,
      });
    }
  });
});

describe("ProblemReportsList", () => {
  it("lists reports with screen, user, and attachments and exports a zip", async () => {
    const exportedPaths: string[] = [];
    installFakeShopos({
      "reports.list": () => ({ reports: [SAMPLE_REPORT] }),
      "reports.export": (input) => {
        exportedPaths.push((input as { filePath: string }).filePath);
        return { filePath: (input as { filePath: string }).filePath };
      },
    });

    renderWithTheme(
      <ToastProvider>
        <ProblemReportsList />
      </ToastProvider>,
    );

    const row = await screen.findByTestId(TEST_IDS.row);
    expect(row.textContent).toContain("bill");
    expect(row.textContent).toContain("Rajesh");
    expect(row.textContent).toContain("Printer skipped a line");
    expect(row.textContent).toContain("Photo");
    expect(row.textContent).toContain("Voice");

    await userEvent.type(screen.getByTestId(TEST_IDS.exportPathInput), "/tmp/reports.zip");
    await userEvent.click(screen.getByTestId(TEST_IDS.exportButton));

    await waitFor(() => expect(exportedPaths).toEqual(["/tmp/reports.zip"]));
  });
});
