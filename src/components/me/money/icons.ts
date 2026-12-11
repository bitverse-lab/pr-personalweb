import type { IconType } from "react-icons";
import {
  FiBook,
  FiBriefcase,
  FiCoffee,
  FiFileText,
  FiFilm,
  FiGift,
  FiHeart,
  FiHome,
  FiNavigation,
  FiPocket,
  FiShield,
  FiShoppingBag,
  FiSmartphone,
  FiStar,
  FiTag,
  FiTrendingUp,
  FiUmbrella,
  FiZap,
} from "react-icons/fi";


/** Icons a pocket or category can wear; the name is what the database stores. */
export const MONEY_ICONS: Record<string, IconType> = {
  wallet: FiPocket,
  coffee: FiCoffee,
  "shopping-bag": FiShoppingBag,
  home: FiHome,
  navigation: FiNavigation,
  "file-text": FiFileText,
  zap: FiZap,
  smartphone: FiSmartphone,
  heart: FiHeart,
  shield: FiShield,
  umbrella: FiUmbrella,
  gift: FiGift,
  film: FiFilm,
  book: FiBook,
  briefcase: FiBriefcase,
  "trending-up": FiTrendingUp,
  star: FiStar,
  tag: FiTag,
};

export function moneyIcon(name: string): IconType {
  return MONEY_ICONS[name] ?? FiTag;
}
