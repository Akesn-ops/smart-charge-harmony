import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const RecommendInput = z.object({
  latitude: z.number(),
  longitude: z.number(),
  batteryPercent: z.number().min(0).max(100),
  preferences: z.string().optional(),
  chargers: z.array(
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
  ),
});

export const recommendCharger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => RecommendInput.parse(raw))
  .handler(async ({ data }) => {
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

    const prompt = `You are ChargeLink's assistant, an EV charging marketplace in Lebanon. The driver is at (${data.latitude}, ${data.longitude}) with battery at ${data.batteryPercent}%. Preferences: ${data.preferences ?? "none"}.

Nearby chargers:
${list}

Pick the BEST charger considering availability, power matched to urgency (low battery = more power), price in USD and distance. Answer in 2-3 clear sentences in the driver's language (default English, Arabic if they use it). Start with the charger name in brackets, e.g. [Beirut Downtown Hub] It is your best option because...`;

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt,
      });
      return { text };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI unavailable";
      if (msg.includes("429")) return { text: "AI service is busy. Try again in a few seconds." };
      if (msg.includes("402")) return { text: "AI credits exhausted. Contact the administrator." };
      return { text: "Could not generate a recommendation right now. Try again." };
    }
  });

const ChatInput = z.object({
  message: z.string().min(1),
  lang: z.enum(["en", "ar", "fr"]).default("ar"),
});

export const chatAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => ChatInput.parse(raw))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    const gateway = createLovableAiGatewayProvider(key);

    const langInstruction =
      data.lang === "ar"
        ? "Respond in Arabic."
        : data.lang === "en"
          ? "Respond in English."
          : "Respond in English.";

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt: `You are ChargeLink's EV charging assistant for drivers in Lebanon (prices in USD, indicative LBP equivalents). Be concise (max 4 sentences). Help with charging planning, connector compatibility, route suggestions, and price estimates. ${langInstruction}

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
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    const gateway = createLovableAiGatewayProvider(key);

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt: `You are a pricing analyst for an EV charging marketplace in Lebanon. City: ${data.city}. Power: ${data.power_kw}kW. Connector: ${data.connector}. Average local price per kWh in USD: ${data.avgLocalPrice ?? "unknown"}.

Suggest an optimal price per kWh in USD that maximises revenue while staying competitive. Answer ONLY with the number and a very short justification. Example: "0.55 — competitive for 150kW during daytime".`,
      });
      return { text };
    } catch {
      return { text: "Unavailable" };
    }
  });
