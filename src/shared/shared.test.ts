import { describe, expect, it } from "vitest";
import {
  CATEGORY_FLAVORS,
  CURATED_CATEGORY_ICONS,
  DEFAULT_CATEGORIES,
  MASCOT_FLAVORS,
  amountCentsSchema,
  categoryFlavorSchema,
  clampDayToCompetencia,
  competenciaSchema,
  entrySchema,
  formatCompactBRL,
  formatCurrencyBRL,
  mascotFlavorSchema,
  splitCurrencyParts,
} from "./index.ts";

describe("Domínio compartilhado (src/shared)", () => {
  it("impõe a Flavor-Has-Meaning Rule proibindo Limão em categorias", () => {
    expect(Object.keys(CATEGORY_FLAVORS)).toEqual([
      "goiaba",
      "maracuja",
      "ceu",
      "acai",
      "cupuacu",
      "chocolate",
      "coco_queimado",
      "pistache",
    ]);
    expect(categoryFlavorSchema.safeParse("goiaba").success).toBe(true);
    expect(categoryFlavorSchema.safeParse("cupuacu").success).toBe(true);
    expect(categoryFlavorSchema.safeParse("chocolate").success).toBe(true);
    expect(categoryFlavorSchema.safeParse("coco_queimado").success).toBe(true);
    expect(categoryFlavorSchema.safeParse("pistache").success).toBe(true);
    expect(categoryFlavorSchema.safeParse("limao").success).toBe(false);
    expect(categoryFlavorSchema.safeParse("verde").success).toBe(false);
  });

  it("expõe os 10 Sabores oficiais do Dindin Bot e valida apenas sabores permitidos", () => {
    expect(Object.keys(MASCOT_FLAVORS)).toEqual([
      "ninho",
      "chocolate",
      "pedacinho_do_ceu",
      "biscoito",
      "coco_queimado",
      "morango",
      "limao",
      "maracuja",
      "acai",
      "pistache",
    ]);
    expect(mascotFlavorSchema.safeParse("limao").success).toBe(true);
    expect(mascotFlavorSchema.safeParse("pedacinho_do_ceu").success).toBe(true);
    expect(mascotFlavorSchema.safeParse("uva").success).toBe(false);
  });

  it("define as 5 Categorias padrão com ícones presentes no catálogo curado", () => {
    expect(DEFAULT_CATEGORIES.map((c) => [c.name, c.flavor, c.icon])).toEqual([
      ["Moradia", "goiaba", "home"],
      ["Mercado", "maracuja", "shopping-cart"],
      ["Transporte", "ceu", "car"],
      ["Lazer", "acai", "sparkles"],
      ["Assinaturas", "cupuacu", "repeat"],
    ]);

    for (const category of DEFAULT_CATEGORIES) {
      expect(CURATED_CATEGORY_ICONS).toContain(category.icon);
    }
  });

  it("formata valores inteiros em centavos para pt-BR separando centavos para Centavos Recede", () => {
    expect(splitCurrencyParts(184000)).toEqual({
      sign: "",
      symbol: "R$",
      integerPart: "1.840",
      decimalPart: ",00",
    });
    expect(splitCurrencyParts(-25050)).toEqual({
      sign: "-",
      symbol: "R$",
      integerPart: "250",
      decimalPart: ",50",
    });
    expect(splitCurrencyParts(99)).toEqual({
      sign: "",
      symbol: "R$",
      integerPart: "0",
      decimalPart: ",99",
    });

    expect(formatCurrencyBRL(184000)).toBe("R$ 1.840,00");
    expect(formatCurrencyBRL(0)).toBe("R$ 0,00");
    expect(formatCurrencyBRL(-25050)).toBe("-R$ 250,50");
    expect(formatCompactBRL(155000)).toBe("R$ 1.550");
    expect(formatCompactBRL(155050)).toBe("R$ 1.550,50");
  });

  it("valida Competência (YYYY-MM) e quantias em centavos inteiros positivos", () => {
    expect(competenciaSchema.safeParse("2026-12").success).toBe(true);
    expect(competenciaSchema.safeParse("2026-01").success).toBe(true);
    expect(competenciaSchema.safeParse("2026-00").success).toBe(false);
    expect(competenciaSchema.safeParse("2026-13").success).toBe(false);
    expect(competenciaSchema.safeParse("12-2026").success).toBe(false);

    expect(amountCentsSchema.safeParse(1).success).toBe(true);
    expect(amountCentsSchema.safeParse(520000).success).toBe(true);
    expect(amountCentsSchema.safeParse(0).success).toBe(false);
    expect(amountCentsSchema.safeParse(-100).success).toBe(false);
    expect(amountCentsSchema.safeParse(12.5).success).toBe(false);

    expect(
      entrySchema.safeParse({
        id: "ent-0",
        userId: "user-1",
        kind: "expense",
        amountCents: 0,
        occurredOn: "2026-12-01",
        competencia: "2026-12",
        description: "Zero",
        categoryId: "cat-1",
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      }).success,
    ).toBe(false);
  });

  it("ajusta o dia da recorrência ao último dia válido da competência via clampDayToCompetencia", () => {
    expect(clampDayToCompetencia(31, "2026-02")).toBe("2026-02-28");
    expect(clampDayToCompetencia(31, "2028-02")).toBe("2028-02-29");
    expect(clampDayToCompetencia(31, "2027-04")).toBe("2027-04-30");
    expect(clampDayToCompetencia(5, "2027-01")).toBe("2027-01-05");
  });
});
