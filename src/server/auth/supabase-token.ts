import { importJWK, SignJWT, type JWK } from "jose";

export function createSupabaseTokenSigner(supabaseUrl: string, encodedKey: string) {
  const jwk: JWK = JSON.parse(encodedKey);
  if (jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.d || !jwk.kid) {
    throw new Error("SUPABASE_RLS_JWK deve conter uma chave privada ES256 com kid.");
  }
  const key = importJWK(jwk, "ES256");
  return async (userId: string) => new SignJWT({ role: "authenticated" })
    .setProtectedHeader({ alg: "ES256", kid: jwk.kid, typ: "JWT" })
    .setSubject(userId)
    .setIssuer(`${supabaseUrl.replace(/\/$/, "")}/auth/v1`)
    .setAudience("authenticated")
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(await key);
}
