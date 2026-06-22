import fs from "fs";
import path from "path";
import { head, put } from "@vercel/blob";

const BLOB_PATHNAME = process.env.DATABASE_BLOB_PATH ?? "perturb-stores.db";

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === "1";
}

export function useBlobStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function getLocalDbPath(): string {
  return path.join(process.cwd(), "perturb-stores.db");
}

export function requirePersistentStorage(): void {
  if (isVercelRuntime() && !useBlobStorage()) {
    throw new Error(
      "Vercel's filesystem is read-only. Connect a Blob store to this project (Vercel dashboard → Storage → Blob) and redeploy so BLOB_READ_WRITE_TOKEN is available.",
    );
  }
}

export async function loadDatabaseFile(): Promise<Uint8Array | null> {
  if (useBlobStorage()) {
    try {
      const meta = await head(BLOB_PATHNAME);
      const response = await fetch(meta.url);
      if (!response.ok) {
        return null;
      }
      return new Uint8Array(await response.arrayBuffer());
    } catch {
      return null;
    }
  }

  const localPath = getLocalDbPath();
  if (!fs.existsSync(localPath)) {
    return null;
  }

  return new Uint8Array(fs.readFileSync(localPath));
}

export async function saveDatabaseFile(data: Uint8Array): Promise<void> {
  requirePersistentStorage();

  if (useBlobStorage()) {
    await put(BLOB_PATHNAME, Buffer.from(data), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return;
  }

  fs.writeFileSync(getLocalDbPath(), Buffer.from(data));
}

export function storageBackendLabel(): string {
  if (useBlobStorage()) {
    return `vercel-blob:${BLOB_PATHNAME}`;
  }
  return `local:${getLocalDbPath()}`;
}
