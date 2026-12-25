import {
  Briefcase,
  Bus,
  CircleEllipsis,
  Clapperboard,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  PlusCircle,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  laptop: Laptop,
  "trending-up": TrendingUp,
  "plus-circle": PlusCircle,
  home: Home,
  "shopping-cart": ShoppingCart,
  bus: Bus,
  utensils: Utensils,
  zap: Zap,
  "heart-pulse": HeartPulse,
  "shopping-bag": ShoppingBag,
  clapperboard: Clapperboard,
  "graduation-cap": GraduationCap,
  "circle-ellipsis": CircleEllipsis,
};

export const ICON_OPTIONS = Object.keys(ICONS);

export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICONS[name] ?? CircleEllipsis;
  return <Icon className={className} aria-hidden="true" />;
}
