/** Preserve legacy integer defaults/clamping, but never pass malformed input to MongoDB. */
export function parsePagination(query) {
  if (Object.keys(query).some((key) => /^(page|limit)\[/.test(key))) return null;
  function integer(raw, fallback) {
    if (raw === undefined) return fallback;
    if (typeof raw !== "string" || !/^-?\d+$/.test(raw)) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : null;
  }
  const requestedPage = integer(query.page, 1);
  const requestedLimit = integer(query.limit, 5);
  if (requestedPage === null || requestedLimit === null) return null;
  const page = Math.max(1, requestedPage || 1);
  const limit = Math.min(20, Math.max(1, requestedLimit || 5));
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) return null;
  return { page, limit, skip };
}
