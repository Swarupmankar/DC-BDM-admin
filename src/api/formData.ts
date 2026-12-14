/**
 * multipart/form-data for uploads (top-up proofs, QR images). Empty values are
 * left out so the server applies its defaults. Don't set Content-Type: the
 * browser adds the boundary.
 */
export function toFormData(fields: Record<string, string | number | boolean | Blob | null | undefined>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null || v === "") continue;
    fd.append(k, v instanceof Blob ? v : String(v));
  }
  return fd;
}
