export const ACCOUNT_INTENTS = ["driver", "host", "both"] as const;
export type AccountIntent = typeof ACCOUNT_INTENTS[number];
export type AccountMode = "driver" | "host" | "admin";

export function intentDestination(intent: AccountIntent, isHost: boolean): "/app" | "/host" | "/host/new" {
  return intent === "driver" ? "/app" : isHost ? "/host" : "/host/new";
}

export function usesBothModes(intent: AccountIntent | null, roles: readonly string[]) {
  return intent === "both" || (intent === null && roles.includes("driver") && roles.includes("host"));
}

export const MODE_NOTIFICATION_KINDS = {
  driver: ["power", "payment_ready", "support_reply"],
  host: ["booking", "booking_cancelled", "charger_approved", "charger_rejected", "charge_failed", "support_reply"],
  admin: ["charger_pending", "support_new", "host_lead_new", "support_reply"],
} satisfies Record<AccountMode, string[]>;