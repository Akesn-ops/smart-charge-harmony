import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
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

    const prompt = `Eres el asistente de ChargeLink, un marketplace de carga EV. El conductor está en (${data.latitude}, ${data.longitude}) con batería al ${data.batteryPercent}%. Preferencias: ${data.preferences ?? "ninguna"}.

Cargadores cercanos:
${list}

Elige el MEJOR cargador considerando disponibilidad, potencia adecuada a la urgencia (batería baja = más potencia), precio y distancia. Responde en 2-3 frases claras en el idioma que use el conductor (por defecto español). Comienza con el nombre del cargador entre corchetes, ej: [Hub Providencia] Es tu mejor opción porque...`;

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt,
      });
      return { text };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI unavailable";
      if (msg.includes("429")) return { text: "Servicio IA con alto tráfico. Intenta en unos segundos." };
      if (msg.includes("402")) return { text: "Créditos de IA agotados. Contacta al administrador." };
      return { text: "No pude generar recomendación ahora. Prueba de nuevo." };
    }
  });

const ChatInput = z.object({
  message: z.string().min(1),
  lang: z.enum(["es", "en", "ar"]).default("es"),
});

export const chatAssistant = createServerFn({ method: "POST" })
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
          : "Responde en español.";

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt: `You are ChargeLink's EV charging assistant for drivers in Chile and Lebanon. Be concise (max 4 sentences). Help with charging planning, connector compatibility, route suggestions, and price estimates. ${langInstruction}

User: ${data.message}`,
      });
      return { text };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI unavailable";
      if (msg.includes("429")) return { text: "Alto tráfico. Reintenta." };
      if (msg.includes("402")) return { text: "Sin créditos de IA." };
      return { text: "IA no disponible por ahora." };
    }
  });

const PriceInput = z.object({
  city: z.string(),
  power_kw: z.number(),
  connector: z.string(),
  avgLocalPrice: z.number().optional(),
});

export const suggestDynamicPrice = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => PriceInput.parse(raw))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    const gateway = createLovableAiGatewayProvider(key);

    try {
      const { text } = await generateText({
        model: gateway("openai/gpt-5.5"),
        prompt: `Eres un analista de precios para un marketplace de carga EV. Ciudad: ${data.city}. Potencia: ${data.power_kw}kW. Conector: ${data.connector}. Precio promedio local por kWh: ${data.avgLocalPrice ?? "desconocido"}.

Sugiere un precio óptimo por kWh en la moneda local (CLP para Chile, USD para Líbano) que maximice ingresos manteniendo competitividad. Responde SOLO con el número y una frase muy corta de justificación. Ejemplo: "280 CLP — competitivo para 150kW en horario diurno".`,
      });
      return { text };
    } catch {
      return { text: "No disponible" };
    }
  });
