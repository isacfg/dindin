import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { InMemoryAuthAdapter, InMemoryStorageAdapter } from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";
import worker from "./index.ts";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngDimensions(buffer: Buffer): { width: number; height: number } {
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

describe("Seam 1 · CORS Capacitor & PWA / Capacitor Packaging", () => {
  it("responde preflight OPTIONS e requisições reais apenas para origens Capacitor padrão (https://localhost e capacitor://localhost)", async () => {
    const app = createApp({
      authAdapter: new InMemoryAuthAdapter(),
      storageAdapter: new InMemoryStorageAdapter(),
    });

    const allowedOrigins = ["https://localhost", "capacitor://localhost"];

    for (const origin of allowedOrigins) {
      const preflight = await app.request("/api/entries", {
        method: "OPTIONS",
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
      });

      expect(preflight.status).toBe(204);
      expect(preflight.headers.get("access-control-allow-origin")).toBe(origin);
      const allowHeaders = preflight.headers.get("access-control-allow-headers") ?? "";
      expect(allowHeaders).toContain("Authorization");
      expect(allowHeaders).toContain("Content-Type");

      const health = await app.request("/api/health", {
        headers: { Origin: origin },
      });
      expect(health.status).toBe(200);
      expect(health.headers.get("access-control-allow-origin")).toBe(origin);
    }
  });

  it("não envia Access-Control-Allow-Origin para origens desconhecidas ou http://localhost sem CORS_ORIGINS", async () => {
    const app = createApp({
      authAdapter: new InMemoryAuthAdapter(),
      storageAdapter: new InMemoryStorageAdapter(),
    });

    for (const untrusted of [
      "http://localhost",
      "https://evil.example",
      "http://attacker.test",
    ]) {
      const preflight = await app.request("/api/entries", {
        method: "OPTIONS",
        headers: {
          Origin: untrusted,
          "Access-Control-Request-Method": "POST",
        },
      });
      expect(preflight.headers.get("access-control-allow-origin")).toBeNull();

      const health = await app.request("/api/health", {
        headers: { Origin: untrusted },
      });
      expect(health.status).toBe(200);
      expect(health.headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  it("corsOrigins customizado e CORS_ORIGINS liberam origens explícitas (incluindo http://localhost em dev)", async () => {
    const app = createApp({
      authAdapter: new InMemoryAuthAdapter(),
      storageAdapter: new InMemoryStorageAdapter(),
      corsOrigins: ["https://app.dindin.app"],
    });

    const allowed = await app.request("/api/health", {
      headers: { Origin: "https://app.dindin.app" },
    });
    expect(allowed.headers.get("access-control-allow-origin")).toBe(
      "https://app.dindin.app",
    );

    const rejected = await app.request("/api/health", {
      headers: { Origin: "capacitor://localhost" },
    });
    expect(rejected.headers.get("access-control-allow-origin")).toBeNull();

    const workerResponse = await worker.fetch(
      new Request("https://api.dindin.app/api/health", {
        headers: { Origin: "http://localhost" },
      }),
      { DB: {} as D1Database, CORS_ORIGINS: "http://localhost,https://preview.dindin.app" },
      {} as ExecutionContext,
    );
    expect(workerResponse.status).toBe(200);
    expect(workerResponse.headers.get("access-control-allow-origin")).toBe(
      "http://localhost",
    );
  });

  it("public/manifest.webmanifest e ícones SVG/PNG do Dindin Bot são válidos", () => {
    const publicDir = resolve(process.cwd(), "public");
    const manifestRaw = readFileSync(
      resolve(publicDir, "manifest.webmanifest"),
      "utf-8",
    );
    const manifest = JSON.parse(manifestRaw) as {
      name: string;
      short_name: string;
      description: string;
      lang: string;
      start_url: string;
      scope: string;
      display: string;
      orientation: string;
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    };

    expect(manifest.name).toBe("dindin");
    expect(manifest.short_name).toBe("dindin");
    expect(manifest.description).toBe("Veja quanto sobra do seu mês em segundos.");
    expect(manifest.lang).toBe("pt-BR");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("portrait");
    expect(manifest.background_color).toBe("#F6F8FA");
    expect(manifest.theme_color).toBe("#F6F8FA");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(4);

    for (const icon of manifest.icons) {
      const relativePath = icon.src.replace(/^\/+/, "");
      const filePath = resolve(publicDir, relativePath);
      const buffer = readFileSync(filePath);

      if (icon.type === "image/svg+xml") {
        const svgText = buffer.toString("utf-8");
        expect(svgText).toContain("<svg");
        expect(svgText).toContain("#11151C");
        expect(svgText).toContain("#36C783");
      } else if (icon.type === "image/png") {
        expect(buffer.subarray(0, 8)).toEqual(PNG_SIGNATURE);
        const [expectedW, expectedH] = icon.sizes.split("x").map(Number);
        expect(readPngDimensions(buffer)).toEqual({
          width: expectedW,
          height: expectedH,
        });
      }
    }

    const iconSources = manifest.icons.map((i) => i.src);
    expect(iconSources).toContain("/icons/dindin-bot.svg");
    expect(iconSources).toContain("/icons/icon-192.png");
    expect(iconSources).toContain("/icons/icon-512.png");
    expect(iconSources).toContain("/icons/icon-512-maskable.png");
  });

  it("capacitor.config.ts define webDir dist/client, androidScheme https e StatusBar", async () => {
    const mod = (await import("../../capacitor.config.ts")) as {
      default: {
        appId: string;
        appName: string;
        webDir: string;
        server?: { androidScheme?: string };
        plugins?: { StatusBar?: { style?: string; backgroundColor?: string } };
      };
    };

    expect(mod.default.appId).toBe("app.dindin.mobile");
    expect(mod.default.appName).toBe("dindin");
    expect(mod.default.webDir).toBe("dist/client");
    expect(mod.default.server?.androidScheme).toBe("https");
    expect(mod.default.plugins?.StatusBar).toEqual({
      style: "LIGHT",
      backgroundColor: "#F6F8FA",
    });
  });

  it("createHttpApiClient normaliza baseUrl sem gerar barra dupla //api/health", async () => {
    const { createHttpApiClient } = await import("../client/adapters/http.ts");
    const calls: string[] = [];

    const client = createHttpApiClient({
      baseUrl: "https://api.dindin.app/",
      fetchImpl: async (input) => {
        calls.push(String(input));
        return new Response(
          JSON.stringify({
            status: "ok",
            service: "dindin-api",
            timestamp: "2026-12-07T00:00:00.000Z",
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      },
    });

    const health = await client.getHealth();
    expect(health.status).toBe("ok");
    expect(calls).toEqual(["https://api.dindin.app/api/health"]);
  });

  it("index.html declara manifesto PWA, ícones Apple/SVG e sincronia pré-pintura de tema", () => {
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf-8");

    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="/icons/dindin-bot.svg" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/icon-192.png" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="dindin" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-status-bar-style" content="default" />');
    expect(html).toContain('meta[name="apple-mobile-web-app-status-bar-style"]');
    expect(html).toContain("black-translucent");
  });
});
