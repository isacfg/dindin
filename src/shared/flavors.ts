export const CATEGORY_FLAVOR_IDS = [
  "goiaba",
  "maracuja",
  "ceu",
  "acai",
  "cupuacu",
  "chocolate",
  "coco_queimado",
  "pistache",
] as const;

export type CategoryFlavorId = (typeof CATEGORY_FLAVOR_IDS)[number];

export interface CategoryFlavorPalette {
  color: string;
  softBg: string;
  iconColor: string;
}

export interface CategoryFlavorSpec {
  id: CategoryFlavorId;
  label: string;
  light: CategoryFlavorPalette;
  dark: CategoryFlavorPalette;
}

/**
 * Sabores permitidos para Categorias de gasto (DESIGN.md · Flavor-Has-Meaning Rule).
 * Limão é reservado estritamente à Sobra livre e nunca entra neste catálogo.
 */
export const CATEGORY_FLAVORS: Record<CategoryFlavorId, CategoryFlavorSpec> = {
  goiaba: {
    id: "goiaba",
    label: "Goiaba",
    light: { color: "#E85D75", softBg: "#FCECEF", iconColor: "#C93A54" },
    dark: { color: "#FF6B84", softBg: "#2B1820", iconColor: "#FF7D93" },
  },
  maracuja: {
    id: "maracuja",
    label: "Maracujá",
    light: { color: "#E69F00", softBg: "#FDF4DF", iconColor: "#B47800" },
    dark: { color: "#FFB020", softBg: "#2B2214", iconColor: "#FFB938" },
  },
  ceu: {
    id: "ceu",
    label: "Céu",
    light: { color: "#2E86DE", softBg: "#E8F2FC", iconColor: "#1E6BB8" },
    dark: { color: "#4DA3FF", softBg: "#152336", iconColor: "#66B2FF" },
  },
  acai: {
    id: "acai",
    label: "Açaí",
    light: { color: "#7A3EB1", softBg: "#F2EBF9", iconColor: "#672F9B" },
    dark: { color: "#A26BFF", softBg: "#231A34", iconColor: "#B68AFF" },
  },
  cupuacu: {
    id: "cupuacu",
    label: "Cupuaçu",
    light: { color: "#5E7187", softBg: "#EDF1F5", iconColor: "#4A5B6F" },
    dark: { color: "#7E94AE", softBg: "#1C232E", iconColor: "#9EB2C9" },
  },
  chocolate: {
    id: "chocolate",
    label: "Chocolate",
    light: { color: "#6E3E26", softBg: "#F4ECE8", iconColor: "#4E2B1A" },
    dark: { color: "#B87A56", softBg: "#2A1B14", iconColor: "#D99B66" },
  },
  coco_queimado: {
    id: "coco_queimado",
    label: "Coco Queimado",
    light: { color: "#A66A38", softBg: "#F9F0E6", iconColor: "#7D4C22" },
    dark: { color: "#D4935B", softBg: "#291E14", iconColor: "#E5AA75" },
  },
  pistache: {
    id: "pistache",
    label: "Pistache",
    light: { color: "#6B8F56", softBg: "#EEF4EA", iconColor: "#4B693A" },
    dark: { color: "#93BD7E", softBg: "#1A2616", iconColor: "#A9D195" },
  },
};

export const CARD_COLOR_IDS = [
  "goiaba",
  "maracuja",
  "ceu",
  "acai",
  "cupuacu",
  "grafite",
] as const;

export type CardColorId = (typeof CARD_COLOR_IDS)[number];

export interface CardColorSpec {
  id: CardColorId;
  label: string;
  light: string;
  dark: string;
}

export const CARD_COLORS: Record<CardColorId, CardColorSpec> = {
  goiaba: { id: "goiaba", label: "Goiaba", light: "#E85D75", dark: "#FF6B84" },
  maracuja: { id: "maracuja", label: "Maracujá", light: "#E69F00", dark: "#FFB020" },
  ceu: { id: "ceu", label: "Céu", light: "#2E86DE", dark: "#4DA3FF" },
  acai: { id: "acai", label: "Açaí", light: "#7A3EB1", dark: "#A26BFF" },
  cupuacu: { id: "cupuacu", label: "Cupuaçu", light: "#5E7187", dark: "#7E94AE" },
  grafite: { id: "grafite", label: "Grafite", light: "#11151C", dark: "#94A0B3" },
};

export const MASCOT_FLAVOR_IDS = [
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
] as const;

export type MascotFlavorId = (typeof MASCOT_FLAVOR_IDS)[number];

export interface MascotThemePalette {
  body: string;
  bodyStroke: string;
  visor: string;
  eyes: string;
  eyeShine: string;
  knotFill: string;
  knotPleat: string;
  tie: string;
}

export interface MascotFlavorSpec {
  id: MascotFlavorId;
  label: string;
  swatch: string;
  light: MascotThemePalette;
  dark: MascotThemePalette;
}

/**
 * Coleção oficial dos 10 Sabores personalizáveis do Dindin Bot (UC-10 / DESIGN.md).
 */
export const MASCOT_FLAVORS: Record<MascotFlavorId, MascotFlavorSpec> = {
  ninho: {
    id: "ninho",
    label: "Ninho",
    swatch: "#F2E9D8",
    light: {
      body: "#F4EDE1",
      bodyStroke: "#C9BDA9",
      visor: "#1B222E",
      eyes: "#F8F5EE",
      eyeShine: "#E6C78A",
      knotFill: "#E8DEC9",
      knotPleat: "#8B7D66",
      tie: "#6E614C",
    },
    dark: {
      body: "#F4EDE1",
      bodyStroke: "transparent",
      visor: "#11151C",
      eyes: "#F5D99B",
      eyeShine: "#FFFFFF",
      knotFill: "#EFE6D4",
      knotPleat: "#A99677",
      tie: "#D6BC89",
    },
  },
  chocolate: {
    id: "chocolate",
    label: "Chocolate",
    swatch: "#5A3320",
    light: {
      body: "#4E2B1A",
      bodyStroke: "transparent",
      visor: "#2B160C",
      eyes: "#F8ECE2",
      eyeShine: "#D99B66",
      knotFill: "#7B4A31",
      knotPleat: "#351B0E",
      tie: "#3D1F10",
    },
    dark: {
      body: "#6E3E26",
      bodyStroke: "#93593D",
      visor: "#23120A",
      eyes: "#F6DEC9",
      eyeShine: "#FFB980",
      knotFill: "#9B6549",
      knotPleat: "#462313",
      tie: "#D99B66",
    },
  },
  pedacinho_do_ceu: {
    id: "pedacinho_do_ceu",
    label: "Pedacinho do Céu",
    swatch: "#2E86DE",
    light: {
      body: "#2E86DE",
      bodyStroke: "transparent",
      visor: "#12345A",
      eyes: "#F6FAFF",
      eyeShine: "#80C8FF",
      knotFill: "#69B4F7",
      knotPleat: "#124A85",
      tie: "#14579E",
    },
    dark: {
      body: "#4DA3FF",
      bodyStroke: "transparent",
      visor: "#0F2640",
      eyes: "#E6F4FF",
      eyeShine: "#7FD0FF",
      knotFill: "#B8DDFF",
      knotPleat: "#2B75CC",
      tie: "#4DA3FF",
    },
  },
  biscoito: {
    id: "biscoito",
    label: "Biscoito",
    swatch: "#C6945E",
    light: {
      body: "#D5A670",
      bodyStroke: "#A77B49",
      visor: "#2B1E14",
      eyes: "#FFF8EE",
      eyeShine: "#F2C98A",
      knotFill: "#E8C69B",
      knotPleat: "#7B562D",
      tie: "#6A4722",
    },
    dark: {
      body: "#DDA972",
      bodyStroke: "transparent",
      visor: "#23180F",
      eyes: "#FFF3E0",
      eyeShine: "#FFD291",
      knotFill: "#F2D7B4",
      knotPleat: "#9A6D3C",
      tie: "#C6945E",
    },
  },
  coco_queimado: {
    id: "coco_queimado",
    label: "Coco Queimado",
    swatch: "#9E6B43",
    light: {
      body: "#8C5A34",
      bodyStroke: "transparent",
      visor: "#2A180B",
      eyes: "#FFF7EE",
      eyeShine: "#E5B487",
      knotFill: "#C18D63",
      knotPleat: "#4D2E16",
      tie: "#59351A",
    },
    dark: {
      body: "#A87046",
      bodyStroke: "#C48E64",
      visor: "#241409",
      eyes: "#FFF2E2",
      eyeShine: "#F2C191",
      knotFill: "#D8AE89",
      knotPleat: "#694021",
      tie: "#C78E5F",
    },
  },
  morango: {
    id: "morango",
    label: "Morango",
    swatch: "#E85D75",
    light: {
      body: "#E85D75",
      bodyStroke: "transparent",
      visor: "#4A1220",
      eyes: "#FFF5F7",
      eyeShine: "#FFB3C1",
      knotFill: "#F594A5",
      knotPleat: "#8C1E35",
      tie: "#A62640",
    },
    dark: {
      body: "#FF6B84",
      bodyStroke: "transparent",
      visor: "#3B0E1A",
      eyes: "#FFF2F5",
      eyeShine: "#FFC2CC",
      knotFill: "#FFC2CC",
      knotPleat: "#C43958",
      tie: "#FF6B84",
    },
  },
  limao: {
    id: "limao",
    label: "Limão",
    swatch: "#1FB874",
    light: {
      body: "#11151C",
      bodyStroke: "transparent",
      visor: "#1B222E",
      eyes: "#F6F8FA",
      eyeShine: "#1FB874",
      knotFill: "#36C783",
      knotPleat: "#085734",
      tie: "#0D7044",
    },
    dark: {
      body: "#F4F6F9",
      bodyStroke: "transparent",
      visor: "#11151C",
      eyes: "#2CE08B",
      eyeShine: "#FFFFFF",
      knotFill: "#D5F7E6",
      knotPleat: "#2CE08B",
      tie: "#2CE08B",
    },
  },
  maracuja: {
    id: "maracuja",
    label: "Maracujá",
    swatch: "#E69F00",
    light: {
      body: "#E69F00",
      bodyStroke: "transparent",
      visor: "#3A2600",
      eyes: "#FFFDF5",
      eyeShine: "#FFE082",
      knotFill: "#F5C249",
      knotPleat: "#7E5300",
      tie: "#996600",
    },
    dark: {
      body: "#FFB020",
      bodyStroke: "transparent",
      visor: "#2B1C00",
      eyes: "#FFF8E1",
      eyeShine: "#FFE299",
      knotFill: "#FFE099",
      knotPleat: "#BA7E0A",
      tie: "#FFB020",
    },
  },
  acai: {
    id: "acai",
    label: "Açaí",
    swatch: "#7A3EB1",
    light: {
      body: "#692E9E",
      bodyStroke: "transparent",
      visor: "#240D3B",
      eyes: "#FAF5FF",
      eyeShine: "#D2A8FF",
      knotFill: "#A26BD6",
      knotPleat: "#3C1661",
      tie: "#4D1D7A",
    },
    dark: {
      body: "#8D52CC",
      bodyStroke: "#AE7EE0",
      visor: "#1E0B33",
      eyes: "#F7EEFF",
      eyeShine: "#DFC4FF",
      knotFill: "#D4B8F5",
      knotPleat: "#63329E",
      tie: "#A26BFF",
    },
  },
  pistache: {
    id: "pistache",
    label: "Pistache",
    swatch: "#7FA66B",
    light: {
      body: "#789E65",
      bodyStroke: "transparent",
      visor: "#1E2E18",
      eyes: "#F6FAF3",
      eyeShine: "#C8E6B5",
      knotFill: "#A8C995",
      knotPleat: "#3B592D",
      tie: "#476937",
    },
    dark: {
      body: "#93BD7E",
      bodyStroke: "transparent",
      visor: "#172412",
      eyes: "#F0FAEB",
      eyeShine: "#D7F0C7",
      knotFill: "#CDE5BE",
      knotPleat: "#598047",
      tie: "#93BD7E",
    },
  },
};
