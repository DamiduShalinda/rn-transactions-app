import {
  CarFront,
  Bus,
  CircleHelp,
  Film,
  Gift,
  HeartPulse,
  Home,
  type LucideIcon,
  Plane,
  ReceiptText,
  ShoppingBag,
  Smartphone,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

const iconMap: Record<string, LucideIcon> = {
  'utensils-crossed': UtensilsCrossed,
  bus: Bus,
  'car-front': CarFront,
  plane: Plane,
  'receipt-text': ReceiptText,
  'shopping-bag': ShoppingBag,
  'heart-pulse': HeartPulse,
  home: Home,
  wallet: Wallet,
  smartphone: Smartphone,
  gift: Gift,
  film: Film,
  'circle-help': CircleHelp,
};

export const availableCategoryIcons = Object.keys(iconMap);
export const availableCategoryEmojis = [
  '🍔', '🥗', '☕', '🛒', '🧾', '💡', '🏠', '🚗', '🚌', '✈️',
  '⛽', '💊', '🏥', '🎁', '🎬', '🎉', '📚', '💼', '💳', '💰',
  '🐶', '👶', '🧳', '🏖️', '🎮', '🧩', '📦', '🛠️', '🍷', '🍕',
];

type CategoryIconProps = {
  icon: string;
  color: string;
};

export function CategoryIcon({ icon, color }: CategoryIconProps) {
  const Icon = iconMap[icon];

  return (
    <View style={[styles.box, { backgroundColor: `${color}20` }]}> 
      {Icon
        ? <Icon size={18} color={color} />
        : <Text style={styles.emoji}>{icon || '🧩'}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    borderRadius: 12,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  emoji: {
    fontSize: 18,
    lineHeight: 22,
  },
});
