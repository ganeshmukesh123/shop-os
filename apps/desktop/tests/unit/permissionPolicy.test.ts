import {
  createMicrophoneArm,
  installPermissionPolicy,
  type IPermissionPolicyOptions,
  type IPermissionSession,
  isPermissionGranted,
} from "../../src/main/app/permissionPolicy/permissionPolicy";
import { MICROPHONE_ARM_MS } from "../../src/main/app/permissionPolicy/constants";

const PERMISSION_NAMES = [
  "media",
  "geolocation",
  "notifications",
  "midi",
  "clipboard-read",
  "fullscreen",
  "openExternal",
  "unknown-future-permission",
];

describe("isPermissionGranted", () => {
  it.each(PERMISSION_NAMES)("denies %s by default", (permissionName) => {
    expect(isPermissionGranted(permissionName)).toBe(false);
  });
});

describe("installPermissionPolicy", () => {
  // Handler types come from the session contract, so a change in Electron's signature fails typecheck.
  type RequestHandler = NonNullable<
    Parameters<IPermissionSession["setPermissionRequestHandler"]>[0]
  >;
  type CheckHandler = NonNullable<Parameters<IPermissionSession["setPermissionCheckHandler"]>[0]>;
  type RequestArguments = Parameters<RequestHandler>;
  type CheckArguments = Parameters<CheckHandler>;

  const TRUSTED_APP_URL = "file:///Applications/Shop%20OS.app/Contents/Resources/app/index.html";
  const TRUSTED_DEV_URL = "http://localhost:5173";
  const FAKE_WEB_CONTENTS = {
    mainFrame: { url: TRUSTED_APP_URL },
  } as unknown as RequestArguments[0];
  const FAKE_REQUEST_DETAILS = {} as RequestArguments[3];
  const FAKE_CHECK_DETAILS = {} as CheckArguments[3];
  const REQUESTING_ORIGIN = "file://";

  function installOnFakeSession(options?: IPermissionPolicyOptions) {
    const handlers: { request?: RequestHandler; check?: CheckHandler } = {};
    const fakeSession: IPermissionSession = {
      setPermissionRequestHandler: (handler) => void (handlers.request = handler ?? undefined),
      setPermissionCheckHandler: (handler) => void (handlers.check = handler ?? undefined),
    };
    installPermissionPolicy(fakeSession, options);
    return handlers;
  }

  it.each(PERMISSION_NAMES)("answers a request for %s with denied", (permissionName) => {
    const handlers = installOnFakeSession();
    const respond = vi.fn<RequestArguments[2]>();

    handlers.request?.(
      FAKE_WEB_CONTENTS,
      permissionName as RequestArguments[1],
      respond,
      FAKE_REQUEST_DETAILS,
    );

    expect(respond).toHaveBeenCalledExactlyOnceWith(false);
  });

  it.each(PERMISSION_NAMES)("reports %s as not granted on a check", (permissionName) => {
    const handlers = installOnFakeSession();

    const isGranted = handlers.check?.(
      null,
      permissionName as CheckArguments[1],
      REQUESTING_ORIGIN,
      FAKE_CHECK_DETAILS,
    );

    expect(isGranted).toBe(false);
  });

  it("allows audio-only media for the app origin only while armed for 2 minutes", () => {
    let currentTimeMs = 1_700_000_000_000;
    const microphoneArm = createMicrophoneArm(() => currentTimeMs);
    const handlers = installOnFakeSession({
      trustedUrls: [TRUSTED_APP_URL, TRUSTED_DEV_URL],
      microphoneArm,
    });

    const audioRequestDetails = {
      requestingUrl: TRUSTED_APP_URL,
      mediaTypes: ["audio"],
    } as unknown as RequestArguments[3];
    const audioCheckDetails = {
      requestingUrl: TRUSTED_APP_URL,
      mediaType: "audio",
    } as unknown as CheckArguments[3];

    // Denied before arming.
    const respondBefore = vi.fn<RequestArguments[2]>();
    handlers.request?.(FAKE_WEB_CONTENTS, "media", respondBefore, audioRequestDetails);
    expect(respondBefore).toHaveBeenCalledExactlyOnceWith(false);
    expect(handlers.check?.(null, "media", REQUESTING_ORIGIN, audioCheckDetails)).toBe(false);

    // Arm for 2 minutes -> audio from own origin allowed.
    const armedUntil = microphoneArm.arm();
    expect(armedUntil).toBe(currentTimeMs + MICROPHONE_ARM_MS);

    const respondArmed = vi.fn<RequestArguments[2]>();
    handlers.request?.(FAKE_WEB_CONTENTS, "media", respondArmed, audioRequestDetails);
    expect(respondArmed).toHaveBeenCalledExactlyOnceWith(true);
    expect(handlers.check?.(null, "media", REQUESTING_ORIGIN, audioCheckDetails)).toBe(true);

    // Video or mixed audio+video denied even while armed.
    const respondVideo = vi.fn<RequestArguments[2]>();
    handlers.request?.(FAKE_WEB_CONTENTS, "media", respondVideo, {
      requestingUrl: TRUSTED_APP_URL,
      mediaTypes: ["audio", "video"],
    } as unknown as RequestArguments[3]);
    expect(respondVideo).toHaveBeenCalledExactlyOnceWith(false);
    expect(
      handlers.check?.(null, "media", REQUESTING_ORIGIN, {
        requestingUrl: TRUSTED_APP_URL,
        mediaType: "video",
      } as unknown as CheckArguments[3]),
    ).toBe(false);

    // Foreign origin denied even while armed.
    const respondForeign = vi.fn<RequestArguments[2]>();
    handlers.request?.(FAKE_WEB_CONTENTS, "media", respondForeign, {
      requestingUrl: "https://evil.example/page",
      mediaTypes: ["audio"],
    } as unknown as RequestArguments[3]);
    expect(respondForeign).toHaveBeenCalledExactlyOnceWith(false);

    // Dev server own origin allowed while armed.
    const respondDev = vi.fn<RequestArguments[2]>();
    handlers.request?.(FAKE_WEB_CONTENTS, "media", respondDev, {
      requestingUrl: "http://localhost:5173/index.html",
      mediaTypes: ["audio"],
    } as unknown as RequestArguments[3]);
    expect(respondDev).toHaveBeenCalledExactlyOnceWith(true);

    // After 2 minutes elapse, media is denied again.
    currentTimeMs += MICROPHONE_ARM_MS;
    const respondExpired = vi.fn<RequestArguments[2]>();
    handlers.request?.(FAKE_WEB_CONTENTS, "media", respondExpired, audioRequestDetails);
    expect(respondExpired).toHaveBeenCalledExactlyOnceWith(false);
    expect(handlers.check?.(null, "media", REQUESTING_ORIGIN, audioCheckDetails)).toBe(false);
  });
});
