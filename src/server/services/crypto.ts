const AES_KEY_BYTE_LENGTH = 32;
const GCM_IV_BYTE_LENGTH = 12;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function decodeBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importAesGcmKey(
  base64Key: string,
  usage: KeyUsage,
): Promise<CryptoKey> {
  const trimmed = base64Key.trim();
  if (!trimmed) {
    throw new Error("INVALID_ENCRYPTION_KEY");
  }

  let keyBytes: Uint8Array<ArrayBuffer>;
  try {
    keyBytes = decodeBase64(trimmed);
  } catch {
    throw new Error("INVALID_ENCRYPTION_KEY");
  }

  if (keyBytes.byteLength !== AES_KEY_BYTE_LENGTH) {
    throw new Error("INVALID_ENCRYPTION_KEY");
  }

  return crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

/**
 * Cifra um segredo em texto plano com AES-256-GCM usando IV aleatório de 12 bytes.
 */
export async function encryptSecret(
  plaintext: string,
  base64Key: string,
): Promise<{ ciphertext: string; iv: string }> {
  const key = await importAesGcmKey(base64Key, "encrypt");
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(GCM_IV_BYTE_LENGTH)));
  const encoded = textEncoder.encode(plaintext);
  const plaintextBytes = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  plaintextBytes.set(encoded);

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintextBytes,
  );

  return {
    ciphertext: encodeBase64(new Uint8Array(encryptedBuffer)),
    iv: encodeBase64(iv),
  };
}

/**
 * Decifra um segredo cifrado com AES-256-GCM validando a tag de autenticação.
 */
export async function decryptSecret(
  ciphertextB64: string,
  ivB64: string,
  base64Key: string,
): Promise<string> {
  const key = await importAesGcmKey(base64Key, "decrypt");
  const iv = decodeBase64(ivB64);
  if (iv.byteLength !== GCM_IV_BYTE_LENGTH) {
    throw new Error("INVALID_ENCRYPTION_IV");
  }
  const ciphertext = decodeBase64(ciphertextB64);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext,
  );

  return textDecoder.decode(decryptedBuffer);
}

/**
 * Gera preview mascarado de um identificador (ex.: clientId -> "abcd…1234").
 */
export function maskIdentifierPreview(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) {
    return "…";
  }
  if (trimmed.length < 10) {
    return `${trimmed.slice(0, 4)}…`;
  }
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}

const WEBHOOK_REPLAY_WINDOW_SEC = 300;

function toArrayBufferBytes(value: string): Uint8Array<ArrayBuffer> {
  const encoded = textEncoder.encode(value);
  const bytes = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  bytes.set(encoded);
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function computePluggyHmacBytes(
  timestampSec: number,
  rawBody: string,
  secret: string,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBufferBytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const payload = `${timestampSec}.${rawBody}`;
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    toArrayBufferBytes(payload),
  );
  return new Uint8Array(signatureBuffer);
}

/**
 * Gera cabeçalho `X-Pluggy-Signature` no formato `t=<unix_seconds>,v1=<hex_hmac_sha256>`.
 */
export async function signPluggyWebhookPayload(
  timestampSec: number,
  rawBody: string,
  secret: string,
): Promise<string> {
  const macBytes = await computePluggyHmacBytes(timestampSec, rawBody, secret);
  return `t=${timestampSec},v1=${bytesToHex(macBytes)}`;
}

/**
 * Valida cabeçalho `X-Pluggy-Signature` (`t=...,v1=...`) com HMAC-SHA256 em
 * tempo constante e janela anti-replay de 300 segundos.
 */
export async function verifyPluggyWebhookSignature(
  headerValue: string | undefined,
  rawBody: string,
  secret: string,
  nowMs: number = Date.now(),
): Promise<boolean> {
  if (!headerValue || !secret) {
    return false;
  }

  let parsedTimestamp: number | null = null;
  const v1HexCandidates: string[] = [];

  for (const part of headerValue.split(",")) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (key === "t") {
      if (!/^\d+$/.test(value)) {
        return false;
      }
      parsedTimestamp = Number(value);
    } else if (key === "v1") {
      v1HexCandidates.push(value);
    }
  }

  if (
    parsedTimestamp === null ||
    !Number.isSafeInteger(parsedTimestamp) ||
    v1HexCandidates.length === 0
  ) {
    return false;
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (Math.abs(nowSec - parsedTimestamp) > WEBHOOK_REPLAY_WINDOW_SEC) {
    return false;
  }

  const expectedMac = await computePluggyHmacBytes(
    parsedTimestamp,
    rawBody,
    secret,
  );

  for (const candidateHex of v1HexCandidates) {
    const candidateBytes = hexToBytes(candidateHex);
    if (candidateBytes && constantTimeEqual(expectedMac, candidateBytes)) {
      return true;
    }
  }

  return false;
}
