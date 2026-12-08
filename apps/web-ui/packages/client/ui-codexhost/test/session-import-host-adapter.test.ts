import { describe, expect, it, vi } from "vitest";
import { en, zh } from "../src/client/locales.ts";
import {
  classifyDefaultSessionImportError,
  createWebSessionImportHostAdapter,
} from "../src/client/session-import-host-adapter.ts";

describe("session-import-host-adapter", () => {
  it("classifies unavailable, select-host, and generic errors", () => {
    const unavailable = new Error("missing");
    unavailable.name = "RendererSessionImportUnavailableError";
    expect(classifyDefaultSessionImportError(unavailable)).toBe("unavailable");

    const selectHost = new Error("choose host");
    selectHost.name = "SessionImportSelectHostError";
    expect(classifyDefaultSessionImportError(selectHost)).toBe("select-host");

    expect(
      classifyDefaultSessionImportError(Object.assign(new Error("not found"), { code: -32601 })),
    ).toBe("unavailable");
    expect(
      classifyDefaultSessionImportError(Object.assign(new Error("unsupported"), { code: -32076 })),
    ).toBe("unavailable");
    expect(classifyDefaultSessionImportError(new Error("network failed"))).toBe("other");
  });

  it("creates a web host adapter with remote icons enabled and openSession wired", () => {
    const openSession = vi.fn();
    const adapter = createWebSessionImportHostAdapter(openSession);
    expect(adapter.host).toBe("web");
    expect(adapter.useRemoteHarnessIcons).toBe(true);
    expect(adapter.showProjectRecoveryOnOpenFailure).toBe(false);
    expect(adapter.openSession).toBe(openSession);
  });
});

it("provides localized Desktop session import labels and concurrent-write guidance", () => {
  expect(zh["import.desktopTitle"]).toBe("会话导入");
  expect(en["import.desktopTitle"]).toBe("Session Import");
  expect(zh["import.desktopRange"]).toContain("{start}-{end}");
  expect(en["import.desktopRange"]).toContain("{start}-{end}");
  expect(zh["import.availabilityNote"]).toContain("可选 Harness 来自当前 Host");
  expect(zh["import.availabilityNote"]).toContain("先在原生客户端关闭该会话再导入");
  expect(zh["import.availabilityNote"]).toContain("避免同时写入");
  expect(en["import.availabilityNote"]).toContain(
    "Available Harnesses come from the selected Host",
  );
  expect(en["import.availabilityNote"]).toContain(
    "close the session in its native client before importing",
  );
  expect(en["import.availabilityNote"]).toContain("avoid concurrent writes");
});
