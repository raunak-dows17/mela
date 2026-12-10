import type { Response } from "express";

export function escapeCsv(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = Array.isArray(value) ? value.join("; ") : String(value);
  // Stop spreadsheet formula injection from participant-supplied text.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export const csvRow = (values: unknown[]) => values.map(escapeCsv).join(",") + "\n";

// res.write returns false when the socket buffer is full. Ignoring that lets a
// large export queue every row in memory. Wait for drain, or for the client to
// disconnect, before writing the next chunk.
export function writeChunk(res: Response, chunk: string) {
  if (res.destroyed || res.writableEnded) return Promise.resolve();
  if (res.write(chunk)) return Promise.resolve();

  return new Promise<void>((resolve) => {
    const done = () => {
      res.off("drain", done);
      res.off("close", done);
      res.off("error", done);
      resolve();
    };
    res.once("drain", done);
    res.once("close", done);
    res.once("error", done);
  });
}
