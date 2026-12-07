import {
  Briefcase,
  Car,
  Coffee,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  PawPrint,
  Plane,
  Repeat,
  Shirt,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { CategoryIconId } from "../../shared/index.ts";

const CATEGORY_ICON_MAP: Record<CategoryIconId, LucideIcon> = {
  home: Home,
  "shopping-cart": ShoppingCart,
  car: Car,
  sparkles: Sparkles,
  repeat: Repeat,
  utensils: Utensils,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  shirt: Shirt,
  "paw-print": PawPrint,
  "gamepad-2": Gamepad2,
  gift: Gift,
  plane: Plane,
  smartphone: Smartphone,
  briefcase: Briefcase,
  coffee: Coffee,
  dumbbell: Dumbbell,
  wrench: Wrench,
  tag: Tag,
};

export interface CategoryIconProps {
  icon: CategoryIconId;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export function CategoryIcon({
  icon,
  className = "h-4 w-4",
  color,
  strokeWidth = 2,
}: CategoryIconProps) {
  const Icon = CATEGORY_ICON_MAP[icon] ?? Tag;
  return (
    <Icon
      className={className}
      color={color}
      strokeWidth={strokeWidth}
      aria-hidden="true"
    />
  );
}
