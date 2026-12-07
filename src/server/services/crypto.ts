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
