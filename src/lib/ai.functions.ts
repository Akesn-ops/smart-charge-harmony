import { createServerFn } from "@tanstack/react-start";
import { generateText, streamText } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";
import { APP_NAME, appName } from "@/lib/brand";
import { LANG_NAMES } from "@/lib/languages";

const RecommendInput = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  locationSource: z.enum(["map", "device"]),
  batteryPercent: z.number().min(0).max(100),
  preferences: z.string().max(300).optional(),
  chargers: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        city: z.string().nullable(),
        distanceKm: z.number(),
        power_kw: z.number(),
        price_per_kwh: z.number(),
        currency: z.string(),
        connector: z.string(),
        is_available: z.boolean(),
        rating: z.number(),
      }),
    )
    .max(50),
});

/**
 * Picks a charger from the driver's real situation: a location they chose for this request
 * (never stored), the battery size from their profile and the charge level they just entered.
 */
export const recommendCharger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => RecommendInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    const { data: profile, error: profileError } = await context.supabase
      .from("profiles")
      .select("vehicle_battery_kwh, vehicle_connector")
      .eq("id", context.userId)
      .single();
    if (profileError) throw new Error(profileError.message);
    const batteryKwh = Number(profile?.vehicle_battery_kwh ?? 0);
    if (!(batteryKwh > 0)) return { kind: "missing_battery" as const, text: "" };
    if (data.chargers.length === 0) return { kind: "no_chargers" as const, text: "" };
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");

    const gateway = createLovableAiGatewayProvider(key);
    const list = data.chargers
      .slice(0, 15)
      .map(
        (c, i) =>
          `#${i + 1} id=${c.id} name="${c.name}" city=${c.city ?? "?"} ${c.power_kw}kW ${c.price_per_kwh} ${c.currency}/kWh ${c.connector} ${c.distanceKm.toFixed(1)}km avail=${c.is_available} rating=${c.rating}`,
      )
      .join("\n");
    const remainingKwh = Math.round(batteryKwh * data.batteryPercent) / 100;
    const where = data.locationSource === "device" ? "the driver's current position" : "the map area the driver chose";
    const connector = profile?.vehicle_connector ? ` Vehicle connector: ${profile.vehicle_connector}.` : "";

    const prompt = `You are ${APP_NAME}'s assistant, an EV charging marketplace in ${country.name}. Distances are measured from ${where}. The vehicle battery is ${batteryKwh} kWh, currently at ${data.batteryPercent}% (about ${remainingKwh} kWh left).${connector} Preferences: ${data.preferences ?? "none"}.

Nearby chargers:
${list}

Pick the BEST charger considering availability, connector compatibility, power matched to urgency (low battery = more power), price in ${country.currency} and distance. Answer in 2-3 clear sentences in the driver's language. Start with the charger name in brackets.`;

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt,
      });
      return { kind: "answer" as const, text };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI unavailable";
      if (msg.includes("429")) return { kind: "busy" as const, text: "" };
      return { kind: "unavailable" as const, text: "" };
    }
  });

const ChatInput = z.object({
  message: z.string().min(1),
  lang: z.enum(["en", "ar", "fr", "es"]).default("ar"),
});

export const chatAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => ChatInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    const gateway = createLovableAiGatewayProvider(key);

    const langInstruction = `Respond in ${LANG_NAMES[data.lang]}.`;

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt: `You are ${APP_NAME}'s EV charging assistant for drivers in ${country.name} (prices in ${country.currency}). Be concise (max 4 sentences). Help with charging planning, connector compatibility, route suggestions, and price estimates. ${langInstruction}

User: ${data.message}`,
      });
      return { text };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI unavailable";
      if (msg.includes("429")) return { text: "High traffic. Try again." };
      if (msg.includes("402")) return { text: "No AI credits left." };
      return { text: "AI is unavailable right now." };
    }
  });

const PriceInput = z.object({
  city: z.string(),
  power_kw: z.number(),
  connector: z.string(),
  avgLocalPrice: z.number().optional(),
});

export const suggestDynamicPrice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => PriceInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    const gateway = createLovableAiGatewayProvider(key);

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt: `You are a pricing analyst for an EV charging marketplace in ${country.name}. City: ${data.city}. Power: ${data.power_kw}kW. Connector: ${data.connector}. Average local price per kWh in ${country.currency}: ${country.avgPricePerKwh || "unknown"}.

Suggest an optimal price per kWh in ${country.currency} that maximises revenue while staying competitive. Answer ONLY with the number and a very short justification.`,
      });
      return { text };
    } catch {
      return { text: "Unavailable" };
    }
  });

// ---------------- Support assistant ----------------

const ASSISTANT_PER_HOUR = 20;
const ASSISTANT_PER_DAY = 60;
const ASSISTANT_ESCALATIONS_PER_DAY = 3;

const AssistantInput = z.object({
  lang: z.enum(["en", "ar", "fr", "es"]).default("ar"),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(20),
});

// Server-side guard: these topics always go to a human, whatever the model says.
const ESCALATE_PATTERNS: { category: "payment" | "charging" | "account" | "other"; re: RegExp }[] = [
  { category: "payment", re: /refund|reimburs|money back|overcharg|charged me|dispute|rembours|litige|factur|استرداد|استرجاع|ارجاع|إرجاع|مصاري|فلوس|نزاع|خلاف|\$\s?\d|\d+\s?(usd|lbp|\$|dollars?|ل\.ل|ليرة)/i },
  { category: "other", re: /shock|spark|fire|smoke|burn|electrocut|wiring|cable.*(damag|hot)|danger|unsafe|choc|étincel|incendie|fumée|danger|câblage|كهربني|صعقة|شرار|حريق|دخان|خطر|تمديد/i },
  { category: "account", re: /password|can'?t log|cannot log|hacked|delete my account|my account|mot de passe|mon compte|كلمة السر|كلمة المرور|حسابي|حذف الحساب/i },
  { category: "other", re: /\b(human|real person|a person|agent|representative|operator|ahmad|support team)\b|parler à (une personne|quelqu|un humain)|un humain|conseiller|hablar con (alguien|una persona)|persona real|agente|موظف|شخص حقيقي|انسان|إنسان|أحمد|احمد|بدي حدا|التحدث مع شخص/i },
  { category: "charging", re: /my (session|booking|reservation|charge)|this (session|charge)|ma (session|réservation|recharge)|جلستي|حجزي|شحنتي/i },
];

const ESCALATE_MARKER = /\[\[ESCALATE(?::(payment|charging|account|other))?\]\]/i;

export const supportAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => AssistantInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildAssistantKnowledge } = await import("./assistant-knowledge");
    const { accountCountry } = await import("./countries.server");
    const country = await accountCountry(context.supabase, context.userId);

    // Per-user rate limit (ad-hoc, counted from assistant_usage).
    const now = Date.now();
    const { data: usage, error: uErr } = await supabaseAdmin
      .from("assistant_usage")
      .select("created_at")
      .eq("user_id", context.userId)
      .gte("created_at", new Date(now - 86_400_000).toISOString())
      .limit(ASSISTANT_PER_DAY);
    if (uErr) throw new Error(uErr.message);
    const rows = usage ?? [];
    const lastHour = rows.filter((r) => now - new Date(r.created_at).getTime() < 3_600_000).length;
    if (rows.length >= ASSISTANT_PER_DAY || lastHour >= ASSISTANT_PER_HOUR) {
      return { kind: "rate_limited" as const, text: "" };
    }
    await supabaseAdmin.from("assistant_usage").insert({ user_id: context.userId });

    const last = data.messages[data.messages.length - 1]!.text;
    const forced = ESCALATE_PATTERNS.find((p) => p.re.test(last));

    let category: "payment" | "charging" | "account" | "other" | null = forced?.category ?? null;
    let answer = "";

    if (!forced) {
      const key = process.env.LOVABLE_API_KEY;
      if (!key) throw new Error("LOVABLE_API_KEY missing");
      const gateway = createLovableAiGatewayProvider(key);
      const langName = LANG_NAMES[data.lang];
      const system = `You are the ${APP_NAME} support assistant (EV charging in the countries it covers). Answer ONLY from the facts below, in ${langName}, in at most 4 short sentences. If the facts do not cover it, say so briefly and suggest the contact form.
HARD RULES — never break them:
- Never promise or suggest a refund, compensation or credit.
- Never decide or take sides in a disagreement between a driver and a host.
- Never state an amount, price total or kWh figure for a specific session or booking.
- Never give safety, electrical, wiring or repair advice.
If the user's question is about a specific charge/session/booking, money owed or paid, a dispute, safety, or their account, output exactly [[ESCALATE:payment]], [[ESCALATE:charging]], [[ESCALATE:account]] or [[ESCALATE:other]] and nothing else.

FACTS:
${buildAssistantKnowledge(data.lang, {
  app: appName(data.lang),
  country: country.names[data.lang] ?? country.name,
  currency: country.currency,
  paymentMethods: country.paymentMethods,
  walletEnabled: country.walletEnabled,
  whatsapp: country.supportWhatsapp,
  languages: country.languages,
})}`;
      try {
        const result = streamText({
          model: gateway("openai/gpt-6-astra"),
          system,
          messages: data.messages.map((m) => ({ role: m.role, content: m.text })),
          providerOptions: { lovable: { reasoningEffort: "low" } },
        });
        answer = (await result.text).trim();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        console.error("supportAssistant", msg);
        return { kind: msg.includes("429") ? ("busy" as const) : ("unavailable" as const), text: "" };
      }
      const m = answer.match(ESCALATE_MARKER);
      if (m) category = (m[1]?.toLowerCase() as typeof category) ?? "other";
      // Output guard: no amounts or refund promises slip through.
      else if (/\$\s?\d|\d+(\.\d+)?\s?(usd|lbp|kwh)|refund|rembours|استرداد/i.test(answer)) category = "payment";
    }

    if (!category) return { kind: "answer" as const, text: answer };

    // Escalate: create an inbox request with the conversation attached (capped per user per day).
    const { count, error: cErr } = await supabaseAdmin
      .from("support_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .eq("via_assistant", true)
      .gte("created_at", new Date(now - 86_400_000).toISOString());
    if (cErr) {
      console.error("supportAssistant escalation count", cErr.message);
      return { kind: "escalate_failed" as const, text: "" };
    }
    if ((count ?? 0) >= ASSISTANT_ESCALATIONS_PER_DAY) return { kind: "escalation_limit" as const, text: "" };
    const transcript = data.messages
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
      .join("\n")
      .slice(0, 3900);
    const { error } = await supabaseAdmin.from("support_requests").insert({
      user_id: context.userId,
      category,
      message: `[Assistant conversation]\n${transcript}`,
      via_assistant: true,
    });
    if (error) {
      console.error("supportAssistant escalate", error.message);
      return { kind: "escalate_failed" as const, text: "" };
    }
    return { kind: "escalated" as const, text: "" };
  });
