/** Stable enquiry choices shared by public pages and server validation. */
export const SOLUTION_LINES = ["generator", "backup", "ev"] as const;
export type SolutionLine = (typeof SOLUTION_LINES)[number];