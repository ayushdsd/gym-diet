/**
 * Icon set (Lucide-style, 24px grid, round caps). One family, one stroke weight.
 * Every icon takes size / color / strokeWidth; a few take `filled`.
 * Icons are decorative by default (hidden from screen readers): give the control around
 * them an accessibilityLabel instead.
 */
import React from 'react';
import { Platform } from 'react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { colors } from '../../constants/theme';

export interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
}

/** Hide decorative icons from screen readers (native only; the props aren't valid DOM attributes). */
const a11yHidden: object =
  Platform.OS === 'web' ? { 'aria-hidden': true } : { accessible: false, importantForAccessibility: 'no-hide-descendants' };

type Shape =
  | { d: string; fill?: boolean }
  | { circle: [number, number, number]; fill?: boolean }
  | { rect: [number, number, number, number, number] };

function make(shapes: Shape[], defaults: { filledByDefault?: boolean } = {}) {
  const IconComponent = ({ size = 24, color = colors.textPrimary, strokeWidth = 2, filled }: IconProps) => {
    const isFilled = filled ?? defaults.filledByDefault ?? false;
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...a11yHidden}
      >
        {shapes.map((s, i) => {
          const fill = 'fill' in s && s.fill && isFilled ? color : 'none';
          if ('d' in s) return <Path key={i} d={s.d} fill={fill} />;
          if ('circle' in s) return <Circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} fill={fill} />;
          return <Rect key={i} x={s.rect[0]} y={s.rect[1]} width={s.rect[2]} height={s.rect[3]} rx={s.rect[4]} fill="none" />;
        })}
      </Svg>
    );
  };
  return IconComponent;
}

export const HomeIcon = make([
  { d: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5Z' },
]);
export const ChatIcon = make([{ d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' }]);
export const AddMealIcon = make([{ circle: [12, 12, 10] }, { d: 'M12 8v8M8 12h8' }]);
export const TrophyIcon = make([
  { d: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22' },
  { d: 'M18 2H6v7a6 6 0 0 0 12 0V2Z', fill: true },
]);
export const TrophyOutlineIcon = TrophyIcon;
export const CalendarIcon = make([{ rect: [3, 4, 18, 18, 2] }, { d: 'M16 2v4M8 2v4M3 10h18' }]);
export const GymIcon = make([
  { d: 'M14.4 14.4 9.6 9.6M18.66 21.51a2 2 0 1 1-2.83-2.83l-1.77 1.77a2 2 0 1 1-2.83-2.83l6.37-6.37a2 2 0 1 1 2.83 2.83l-1.77 1.77a2 2 0 1 1 2.83 2.83zM21.5 21.5l-1.4-1.4M3.9 3.9 2.5 2.5M6.4 12.77a2 2 0 1 1-2.83-2.83l1.77-1.77a2 2 0 1 1-2.83-2.83l2.83-2.83a2 2 0 1 1 2.83 2.83l1.77-1.77a2 2 0 1 1 2.83 2.83z' },
]);
export const DumbbellIcon = GymIcon;
export const ProfileIcon = make([{ circle: [12, 8, 4] }, { d: 'M4 21a8 8 0 0 1 16 0' }]);
export const FlameIcon = make(
  [{ d: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z', fill: true }],
  { filledByDefault: true },
);
export const LayersIcon = make([{ d: 'M12 2 2 7l10 5 10-5-10-5ZM2 17l10 5 10-5M2 12l10 5 10-5' }]);
export const StarIcon = make([
  { d: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z', fill: true },
]);
export const TrashIcon = make([{ d: 'M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6' }]);
export const SendIcon = make([{ d: 'M12 19V5M5 12l7-7 7 7' }]);
export const SmileIcon = make([{ circle: [12, 12, 10] }, { d: 'M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01' }]);
export const PlusIcon = make([{ d: 'M12 5v14M5 12h14' }]);
export const MinusIcon = make([{ d: 'M5 12h14' }]);
export const ChartIcon = make([{ d: 'M3 3v18h18M7 16l4-4 3 3 6-6' }]);
export const CheckIcon = make([{ d: 'M20 6 9 17l-5-5' }]);
export const CheckCircleIcon = make([{ circle: [12, 12, 10] }, { d: 'm9 12 2 2 4-4' }]);
export const ArrowLeftIcon = make([{ d: 'M19 12H5M12 19l-7-7 7-7' }]);
export const ArrowRightIcon = make([{ d: 'M5 12h14M12 5l7 7-7 7' }]);
export const ChevronRightIcon = make([{ d: 'm9 18 6-6-6-6' }]);
export const ChevronLeftIcon = make([{ d: 'm15 18-6-6 6-6' }]);
export const ChevronDownIcon = make([{ d: 'm6 9 6 6 6-6' }]);
export const MapPinIcon = make([{ d: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z' }, { circle: [12, 10, 3] }]);
export const LightbulbIcon = make([
  { d: 'M9 18h6M10 22h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14' },
]);
export const SnowflakeIcon = make([{ d: 'M2 12h20M12 2v20M20 16l-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4' }]);
export const UtensilsIcon = make([{ d: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7' }]);
export const TargetIcon = make([{ circle: [12, 12, 10] }, { circle: [12, 12, 6] }, { circle: [12, 12, 2] }]);
export const SparklesIcon = make([
  { d: 'M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0zM20 3v4M22 5h-4', fill: true },
]);
export const MegaphoneIcon = make([{ d: 'M3 11l18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6' }]);
export const ScaleIcon = make([
  { d: 'M16 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2' },
]);
export const XIcon = make([{ d: 'M18 6 6 18M6 6l12 12' }]);
export const InfoIcon = make([{ circle: [12, 12, 10] }, { d: 'M12 16v-4M12 8h.01' }]);
export const ZapIcon = make([{ d: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z', fill: true }]);
export const BotIcon = make([{ d: 'M12 8V4H8' }, { rect: [4, 8, 16, 12, 2] }, { d: 'M2 14h2M20 14h2M15 13v2M9 13v2' }]);
export const MarsIcon = make([{ circle: [10, 14, 5] }, { d: 'M19 5l-5.4 5.4M15 5h4v4' }]);
export const VenusIcon = make([{ circle: [12, 9, 5] }, { d: 'M12 14v8M9 19h6' }]);
export const TrendingUpIcon = make([{ d: 'M22 7l-8.5 8.5-5-5L2 17M16 7h6v6' }]);
export const AlertCircleIcon = make([{ circle: [12, 12, 10] }, { d: 'M12 8v4M12 16h.01' }]);
export const PartyIcon = make([
  { d: 'M5.8 11.3 2 22l10.7-3.79M4 3h.01M22 8h.01M15 2h.01M22 20h.01M22 2l-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10M22 13l-.82-.33c-.86-.34-1.82.2-1.98 1.11-.11.7-.72 1.22-1.43 1.22H17M11 2l.33.82c.34.86-.2 1.82-1.11 1.98-.7.1-1.22.72-1.22 1.43V7' },
  { d: 'M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z' },
]);
export const DropletIcon = make([{ d: 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z', fill: true }]);
export const MailIcon = make([{ rect: [2, 4, 20, 16, 2] }, { d: 'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7' }]);
export const LockIcon = make([{ rect: [3, 11, 18, 11, 2] }, { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]);
export const EyeIcon = make([{ d: 'M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0' }, { circle: [12, 12, 3] }]);
export const EyeOffIcon = make([
  { d: 'M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M14.12 14.12a3 3 0 1 1-4.24-4.24M2 2l20 20' },
]);
export const SearchIcon = make([{ circle: [11, 11, 8] }, { d: 'm21 21-4.3-4.3' }]);
export const LogOutIcon = make([{ d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9' }]);
export const BellIcon = make([{ d: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0' }]);
export const ClockIcon = make([{ circle: [12, 12, 10] }, { d: 'M12 6v6l4 2' }]);
export const AwardIcon = make([{ circle: [12, 8, 6] }, { d: 'M15.48 12.89 17 22l-5-3-5 3 1.52-9.11' }]);
export const RefreshIcon = make([{ d: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5' }]);
export const WifiOffIcon = make([{ d: 'M12 20h.01M8.5 16.43a5 5 0 0 1 7 0M2 8.82a15 15 0 0 1 4.18-2.65M19 12.86a10 10 0 0 0-2.65-1.94M22 8.82a15 15 0 0 0-11.29-3.76M5 12.86a10 10 0 0 1 5.17-2.69M2 2l20 20' }]);
export const RulerIcon = make([{ d: 'M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0ZM14.5 12.5l2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2' }]);
export const CakeIcon = make([{ d: 'M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01' }]);
export const ActivityIcon = make([{ d: 'M22 12h-4l-3 9L9 3l-3 9H2' }]);
export const EditIcon = make([{ d: 'M12 20h9M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.85.5l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.85z' }]);
export const ShieldIcon = make([{ d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' }]);
export const UsersIcon = make([{ d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' }, { circle: [9, 7, 4] }]);
export const MoonIcon = make([{ d: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' }]);
export const SunIcon = make([{ circle: [12, 12, 4] }, { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }]);
export const CoffeeIcon = make([{ d: 'M10 2v2M14 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1M6 2v2' }]);
export const AppleIcon = make([{ d: 'M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06ZM10 2c1 .5 2 2 2 5' }]);
