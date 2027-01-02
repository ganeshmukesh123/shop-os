import { act, fireEvent, renderHook } from "@testing-library/react";
import { installFakeShopos } from "../../../../tests/helpers/fakeShopos";
import { IDLE_LOCK_CHANGED_EVENT, useIdleLock } from "./useIdleLock";
afterEach(() => {
  vi.useRealTimers();
});
it("throttles activity, reschedules the main-process deadline and locks once", async () => {
  vi.useFakeTimers();
  const touch = vi.fn(() => ({ lockAtMs: Date.now() + 60000 }));
  installFakeShopos({ "session.touch": touch });
  const lock = vi.fn(async () => {});
  renderHook(() => useIdleLock(true, lock));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(9000);
  });
  fireEvent.keyDown(window, { key: "A" });
  expect(touch).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  fireEvent.pointerDown(window);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(59999);
  });
  expect(touch).toHaveBeenCalledTimes(2);
  expect(lock).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(lock).toHaveBeenCalledExactlyOnceWith("session.lock");
});
it("ignores a touch response after leaving the counter", async () => {
  vi.useFakeTimers();
  installFakeShopos({ "session.touch": () => ({ lockAtMs: Date.now() + 60000 }) });
  const lock = vi.fn(async () => {});
  const { unmount } = renderHook(() => useIdleLock(true, lock));
  unmount();
  await vi.advanceTimersByTimeAsync(60000);
  expect(lock).not.toHaveBeenCalled();
});

it("contacts main after a backward clock jump", async () => {
  vi.useFakeTimers();
  const touch = vi.fn(() => ({ lockAtMs: Date.now() + 60000 }));
  installFakeShopos({ "session.touch": touch });
  renderHook(() => useIdleLock(true, async () => {}));
  vi.setSystemTime(Date.now() - 60000);
  fireEvent.keyDown(window, { key: "A" });
  expect(touch).toHaveBeenCalledTimes(2);
});

it("refreshes the deadline immediately when idle lock settings change", () => {
  vi.useFakeTimers();
  const touch = vi.fn(() => ({ lockAtMs: Date.now() + 60000 }));
  installFakeShopos({ "session.touch": touch });
  renderHook(() => useIdleLock(true, async () => {}));
  expect(touch).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event(IDLE_LOCK_CHANGED_EVENT));
  expect(touch).toHaveBeenCalledTimes(2);
});
