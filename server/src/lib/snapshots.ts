import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const SNAPSHOT_DIR = path.resolve(process.cwd(), 'uploads', 'snapshots');
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const MAX_SNAPSHOT_BYTES = 8 * 1024 * 1024; // 8 MB

export async function saveSnapshotDataUrl(
  dataUrl: string | null | undefined,
  prefix: string
): Promise<string | null> {
  if (!dataUrl || !dataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
    return null;
  }

  const base64 = dataUrl.slice(PNG_DATA_URL_PREFIX.length);
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_SNAPSHOT_BYTES) {
    return null;
  }

  await fs.mkdir(SNAPSHOT_DIR, { recursive: true });
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'table';
  const filename = `${safePrefix}-${randomBytes(4).toString('hex')}.png`;
  const filePath = path.join(SNAPSHOT_DIR, filename);
  await fs.writeFile(filePath, buffer);

  return `/uploads/snapshots/${filename}`;
}
