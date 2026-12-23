import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildAuthorizationUrl, marketplaceFee, normalizeStatus, parseSignatureHeader, signatureManifest } from "../src/lib/mercadopago";
import { decryptToken, encryptToken, mpConfig, verifyWebhook } from "../src/lib/mercadopago.server";

describe("Mercado Pago helpers", () => {
  it("builds the Chilean authorization link", () => {
    const url = new URL(buildAuthorizationUrl({ country: "CL", clientId: "123", state: "abc", redirectUri: "https://wasla.test/api/mp/oauth-callback" }));
    expect(url.host).toBe("auth.mercadopago.cl");
    expect(url.searchParams.get("client_id")).toBe("123");
    expect(url.searchParams.get("state")).toBe("abc");
    expect(url.searchParams.get("redirect_uri")).toBe("https://wasla.test/api/mp/oauth-callback");
    expect(() => buildAuthorizationUrl({ country: "LB", clientId: "1", state: "s", redirectUri: "x" })).toThrow();
  });

  it("rounds the commission to whole pesos and never takes everything", () => {
    expect(marketplaceFee(10000, 0.1)).toBe(1000);
    expect(marketplaceFee(1234, 0.1)).toBe(123);
    expect(marketplaceFee(0.45, 0.1, 0.01)).toBe(0.05);
    expect(marketplaceFee(10, 1)).toBe(9);
    expect(marketplaceFee(10000, 0)).toBe(0);
  });

  it("maps Mercado Pago states", () => {
    expect(normalizeStatus("approved")).toBe("approved");
    expect(normalizeStatus("in_process")).toBe("pending");
    expect(normalizeStatus("charged_back")).toBe("refunded");
    expect(normalizeStatus(undefined)).toBe("created");
  });

  it("parses the signature header and builds the signed text", () => {
    expect(parseSignatureHeader("ts=1704908010,v1=abc")).toEqual({ ts: "1704908010", v1: "abc" });
    expect(parseSignatureHeader("v1=abc")).toBeNull();
    expect(signatureManifest("ABC123", "req-1", "17")).toBe("id:abc123;request-id:req-1;ts:17;");
    expect(signatureManifest(null, null, "17")).toBe("ts:17;");
  });
});

describe("Mercado Pago server helpers", () => {
  const key = randomBytes(32).toString("base64");

  it("encrypts and decrypts host tokens", async () => {
    const sealed = await encryptToken("APP_USR-secret", key);
    expect(sealed).not.toContain("APP_USR");
    expect(await decryptToken(sealed, key)).toBe("APP_USR-secret");
    await expect(decryptToken(sealed, randomBytes(32).toString("base64"))).rejects.toThrow();
  });

  it("accepts only correctly signed notifications", async () => {
    const secret = "webhook-secret";
    const ts = "1704908010";
    const v1 = createHmac("sha256", secret).update(signatureManifest("123456", "req-9", ts)).digest("hex");
    const good = new Headers({ "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": "req-9" });
    expect(await verifyWebhook(secret, good, "123456")).toBe(true);
    expect(await verifyWebhook(secret, good, "999")).toBe(false);
    expect(await verifyWebhook("other", good, "123456")).toBe(false);
    expect(await verifyWebhook(secret, new Headers(), "123456")).toBe(false);
  });

  it("stays off until the country's secrets exist", () => {
    expect(mpConfig("CL")).toBeNull();
    expect(mpConfig("cl")).toBeNull();
  });
});
