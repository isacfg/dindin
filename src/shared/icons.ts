/**
 * Catálogo curado de ícones Lucide permitidos para Categorias de gasto.
 * Nomes correspondem aos identificadores oficiais do lucide-react.
 */
export const CURATED_CATEGORY_ICONS = [
  "home",
  "shopping-cart",
  "car",
  "sparkles",
  "repeat",
  "utensils",
  "heart-pulse",
  "graduation-cap",
  "shirt",
  "paw-print",
  "gamepad-2",
  "gift",
  "plane",
  "smartphone",
  "briefcase",
  "coffee",
  "dumbbell",
  "wrench",
  "tag",
] as const;

export type CategoryIconId = (typeof CURATED_CATEGORY_ICONS)[number];
