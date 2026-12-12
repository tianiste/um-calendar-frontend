/**
 * Scroll offsets by history position, recorded before a view change. The router saves its own
 * too late: a shorter incoming view has already clamped the page by then.
 */
export const leftAt = new Map<number, number>()
