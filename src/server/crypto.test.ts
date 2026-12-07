import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  maskIdentifierPreview,
  signPluggyWebhookPayload,
  verifyPluggyWebhookSignature,
} from "./services/crypto.ts";

function generateTestBase64Key(fillByte = 0x42): string {
  const bytes = new Uint8Array(32).fill(fillByte);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

describe("Crypto service (Web Crypto AES-256-GCM)", () => {
  it("realiza round-trip cifrando e decifrando segredos com UTF-8", async () => {
    const key = generateTestBase64Key(0xab);
    const plaintext = "pluggy_secret_café_123456!@#$%";

    const encrypted = await encryptSecret(plaintext, key);
    expect(encrypted.ciphertext).not.toBe(plaintext);
    expect(encrypted.iv).toBeTruthy();

    const decrypted = await decryptSecret(
      encrypted.ciphertext,
      encrypted.iv,
      key,
    );
    expect(decrypted).toBe(plaintext);
  });

  it("gera IV aleatório único de 12 bytes a cada chamada", async () => {
    const key = generateTestBase64Key(0x11);
    const plaintext = "mesmo-segredo-secreto";

    const first = await encryptSecret(plaintext, key);
    const second = await encryptSecret(plaintext, key);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(Uint8Array.from(atob(first.iv), (c) => c.charCodeAt(0))).toHaveLength(
      12,
    );
  });

  it("rejeita chave com tamanho diferente de 32 bytes com INVALID_ENCRYPTION_KEY", async () => {
    const shortKey = btoa("1234567890123456"); // 16 bytes
    await expect(encryptSecret("secret", shortKey)).rejects.toThrow(
      "INVALID_ENCRYPTION_KEY",
    );
    await expect(encryptSecret("secret", "")).rejects.toThrow(
      "INVALID_ENCRYPTION_KEY",
    );
    await expect(
      decryptSecret(btoa("abc"), btoa("123456789012"), shortKey),
    ).rejects.toThrow("INVALID_ENCRYPTION_KEY");
  });

  it("falha ao decifrar ciphertext adulterado ou com outra chave", async () => {
    const keyA = generateTestBase64Key(0x01);
    const keyB = generateTestBase64Key(0x02);
    const encrypted = await encryptSecret("segredo-original", keyA);

    // Outra chave deve falhar na verificação da tag GCM
    await expect(
      decryptSecret(encrypted.ciphertext, encrypted.iv, keyB),
    ).rejects.toThrow();

    // Adulteração de um byte no ciphertext deve falhar
    const bytes = Uint8Array.from(atob(encrypted.ciphertext), (c) =>
      c.charCodeAt(0),
    );
    bytes[0] = bytes[0]! ^ 0xff;
    let tamperedBinary = "";
    for (const byte of bytes) {
      tamperedBinary += String.fromCharCode(byte);
    }
    const tampered = btoa(tamperedBinary);

    await expect(
      decryptSecret(tampered, encrypted.iv, keyA),
    ).rejects.toThrow();
  });

  it("mascara identificadores longos preservando início e fim", () => {
    expect(maskIdentifierPreview("abcd12345678wxyz")).toBe("abcd…wxyz");
    expect(maskIdentifierPreview("  1234567890  ")).toBe("1234…7890");
    expect(maskIdentifierPreview("curto")).toBe("curt…");
    expect(maskIdentifierPreview("ab")).toBe("…");
  });

  it("assina e verifica webhook Pluggy com HMAC-SHA256 no formato t=...,v1=... e janela de 300s", async () => {
    const secret = "whsec_pluggy_test_secret_123";
    const body = JSON.stringify({ event: "item/updated", itemId: "item-1" });
    const nowMs = 1_765_000_000_000;
    const timestampSec = Math.floor(nowMs / 1000);

    const signature = await signPluggyWebhookPayload(
      timestampSec,
      body,
      secret,
    );
    expect(signature).toMatch(new RegExp(`^t=${timestampSec},v1=[0-9a-f]{64}$`));

    expect(
      await verifyPluggyWebhookSignature(signature, body, secret, nowMs + 60_000),
    ).toBe(true);
    expect(
      await verifyPluggyWebhookSignature(signature, body, secret, nowMs + 300_000),
    ).toBe(true);
    // Fora da janela anti-replay (> 300s)
    expect(
      await verifyPluggyWebhookSignature(signature, body, secret, nowMs + 301_000),
    ).toBe(false);
    expect(
      await verifyPluggyWebhookSignature(signature, body, secret, nowMs - 301_000),
    ).toBe(false);
    // Body adulterado ou segredo errado
    expect(
      await verifyPluggyWebhookSignature(
        signature,
        body.replace("item-1", "item-2"),
        secret,
        nowMs,
      ),
    ).toBe(false);
    expect(
      await verifyPluggyWebhookSignature(signature, body, "wrong-secret", nowMs),
    ).toBe(false);
    // Cabeçalho ausente ou malformado
    expect(
      await verifyPluggyWebhookSignature(undefined, body, secret, nowMs),
    ).toBe(false);
    expect(
      await verifyPluggyWebhookSignature("t=abc,v1=123", body, secret, nowMs),
    ).toBe(false);
  });
});
