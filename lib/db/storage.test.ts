import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  getLocalDbPath,
  isVercelRuntime,
  requirePersistentStorage,
  useBlobStorage,
} from "./storage";

describe("storage backend selection", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllEnvs();
  });

  it("uses local file path outside Vercel", () => {
    delete process.env.VERCEL;
    expect(getLocalDbPath()).toContain("perturb-stores.db");
    expect(useBlobStorage()).toBe(false);
    expect(() => requirePersistentStorage()).not.toThrow();
  });

  it("requires Blob storage on Vercel without token", () => {
    vi.stubEnv("VERCEL", "1");
    delete process.env.BLOB_READ_WRITE_TOKEN;

    expect(isVercelRuntime()).toBe(true);
    expect(useBlobStorage()).toBe(false);
    expect(() => requirePersistentStorage()).toThrow(/Blob store/);
  });

  it("allows Vercel when Blob token is configured", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token");

    expect(useBlobStorage()).toBe(true);
    expect(() => requirePersistentStorage()).not.toThrow();
  });
});
