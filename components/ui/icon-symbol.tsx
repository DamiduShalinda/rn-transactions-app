// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { type SymbolViewProps, type SymbolWeight } from 'expo-symbols';
import { type ComponentProps } from 'react';
import { type OpaqueColorValue, type StyleProp, type TextStyle } from 'react-native';

type SFSymbolName = Extract<SymbolViewProps['name'], string>;
type IconMapping = Record<SFSymbolName, ComponentProps<typeof MaterialIcons>['name']>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  'house.fill': 'home',
  'clock.fill': 'history',
  'gearshape.fill': 'settings',
  'slider.horizontal.3': 'tune',
  'dollarsign.circle.fill': 'currency-exchange',
  'person.2.fill': 'people',
  'folder.fill': 'category',
  'externaldrive.fill': 'backup',
  'textformat.size': 'text-fields',
  'sun.max.fill': 'light-mode',
  'moon.fill': 'dark-mode',
  'circle.lefthalf.filled': 'brightness-6',
  'plus': 'add',
  'ellipsis.circle.fill': 'more-horiz',
  'calendar.circle.fill': 'calendar-month',
  'checkmark.circle.fill': 'check-circle',
  'hourglass': 'hourglass-empty',
  'list.bullet': 'subject',
  'tray.fill': 'receipt-long',
  'xmark.circle.fill': 'close',
  'arrow.left': 'west',
  'chevron.left': 'chevron-left',
  'trash': 'delete-outline',
  'trash.fill': 'delete-outline',
  'lock.fill': 'lock-outline',
  'tag.fill': 'label-outline',
  'icloud.and.arrow.up.fill': 'cloud-upload',
  'icloud.and.arrow.down.fill': 'cloud-download',
  'square.and.arrow.up.fill': 'ios-share',
  'arrow.down.document.fill': 'file-upload',
  'person.crop.circle.badge.checkmark': 'login',
  'exclamationmark.triangle.fill': 'warning-amber',
  'creditcard.fill': 'payments',
  'xmark': 'close',
  'radio': 'radio-button-unchecked',
  'largecircle.fill.circle': 'radio-button-checked',
  'paperplane.fill': 'send',
  'chevron.left.forwardslash.chevron.right': 'code',
  'chevron.right': 'chevron-right',
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <MaterialIcons color={color} size={size} name={MAPPING[name]} style={style} />;
}
