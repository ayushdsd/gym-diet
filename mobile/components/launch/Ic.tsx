/**
 * Launch design icon set (from the mockup generator's kit). One family, round caps,
 * drawn on a 24px grid. Decorative: label the control around the icon instead.
 */
import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IcName =
  | 'flame'
  | 'home'
  | 'chart'
  | 'users'
  | 'user'
  | 'plus'
  | 'minus'
  | 'back'
  | 'close'
  | 'chev'
  | 'chevd'
  | 'cam'
  | 'mic'
  | 'chat'
  | 'send'
  | 'edit'
  | 'check'
  | 'snow'
  | 'drop'
  | 'clock'
  | 'trophy'
  | 'fist'
  | 'search'
  | 'pin'
  | 'dumbbell'
  | 'leaf'
  | 'egg'
  | 'bell'
  | 'share'
  | 'download'
  | 'image'
  | 'bolt'
  | 'scale'
  | 'lock'
  | 'star'
  | 'repeat'
  | 'sun'
  | 'pause'
  | 'flash'
  | 'gallery'
  | 'keyboard'
  | 'sparkle'
  | 'cal'
  | 'gift'
  | 'moon'
  | 'phone'
  | 'play'
  | 'swap'
  | 'link'
  | 'timer'
  | 'trash'
  | 'list'
  | 'megaphone'
  | 'call'
  | 'nav'
  | 'ticket'
  | 'gear'
  | 'key'
  | 'logout'
  | 'rotate'
  | 'cube';

const hidden: object = Platform.OS === 'web' ? { 'aria-hidden': true } : { accessible: false, importantForAccessibility: 'no-hide-descendants' };

const SHAPES: Record<IcName, React.ReactNode> = {
  'rotate': <><Path d="M20.5 10.5c.3.5.5 1 .5 1.5 0 2.2-4 4-9 4s-9-1.8-9-4 4-4 9-4c1.1 0 2.2.1 3.2.3" /><Path d="M13.5 5.5l3 2.8-3 2.7" /></>,
  'cube': <><Path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" /></>,
  'flame': <><Path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" /></>,
  'home': <><Path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
  'chart': <><Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  'users': <><Circle cx={9} cy={8} r={3.5} /><Path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
  'user': <><Circle cx={12} cy={8} r={4} /><Path d="M4 21a8 8 0 0 1 16 0" /></>,
  'plus': <><Path d="M12 5v14M5 12h14" /></>,
  'minus': <><Path d="M5 12h14" /></>,
  'back': <><Path d="M15 5l-7 7 7 7" /></>,
  'close': <><Path d="M6 6l12 12M18 6 6 18" /></>,
  'chev': <><Path d="M9 6l6 6-6 6" /></>,
  'chevd': <><Path d="M6 9l6 6 6-6" /></>,
  'cam': <><Path d="M4 8h3l2-3h6l2 3h3v11H4z" /><Circle cx={12} cy={13} r={4} /></>,
  'mic': <><Rect x={9} y={3} width={6} height={11} rx={3} /><Path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  'chat': <><Path d="M4 5h16v11H9l-5 4z" /></>,
  'send': <><Path d="M4 12l16-8-6 16-3-7z" /></>,
  'edit': <><Path d="M4 20h4L19 9l-4-4L4 16z" /></>,
  'check': <><Path d="M5 12.5l4.5 4.5L19 7" /></>,
  'snow': <><Path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" /></>,
  'drop': <><Path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" /></>,
  'clock': <><Circle cx={12} cy={12} r={9} /><Path d="M12 7v5l3 2" /></>,
  'trophy': <><Path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8" /></>,
  'fist': <><Path d="M7 11V7.5a1.5 1.5 0 0 1 3 0V11M10 10V6.5a1.5 1.5 0 0 1 3 0V10M13 10V7a1.5 1.5 0 0 1 3 0v4M16 10.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2a2 2 0 0 1 2-2h3" /></>,
  'search': <><Circle cx={11} cy={11} r={7} /><Path d="M20 20l-4-4" /></>,
  'pin': <><Path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" /><Circle cx={12} cy={9} r={2.5} /></>,
  'dumbbell': <><Path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12" /></>,
  'leaf': <><Path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15zM5 19l8-8" /></>,
  'egg': <><Path d="M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11z" /></>,
  'bell': <><Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" /></>,
  'share': <><Path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6" /></>,
  'download': <><Path d="M12 4v12M7 11l5 5 5-5M5 20h14" /></>,
  'image': <><Rect x={3} y={4} width={18} height={16} rx={2} /><Circle cx={9} cy={10} r={2} /><Path d="M21 16l-5-5-9 9" /></>,
  'bolt': <><Path d="M13 2 4 14h7l-1 8 9-12h-7z" /></>,
  'scale': <><Rect x={3} y={4} width={18} height={16} rx={3} /><Path d="M8 9a5 5 0 0 1 8 0l-3 3" /></>,
  'lock': <><Rect x={5} y={11} width={14} height={10} rx={2} /><Path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  'star': <><Path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></>,
  'repeat': <><Path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5" /></>,
  'sun': <><Circle cx={12} cy={12} r={4} /><Path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5" /></>,
  'pause': <><Path d="M8 5v14M16 5v14" /></>,
  'play': <><Path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></>,
  'swap': <><Path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" /></>,
  'timer': <><Circle cx={12} cy={13} r={8} /><Path d="M12 9v4l2.5 2M10 2h4M12 2v3" /></>,
  'trash': <><Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></>,
  'list': <><Path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></>,
  'link': <><Path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  'flash': <><Path d="M13 2 4 14h7l-1 8 9-12h-7z" /></>,
  'gallery': <><Rect x={3} y={3} width={18} height={18} rx={3} /><Path d="M3 16l5-5 4 4 3-3 6 6" /></>,
  'keyboard': <><Rect x={2} y={6} width={20} height={12} rx={2} /><Path d="M6 10h0M10 10h0M14 10h0M18 10h0M7 14h10" /></>,
  'sparkle': <><Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></>,
  'cal': <><Rect x={3} y={5} width={18} height={16} rx={2} /><Path d="M3 10h18M8 3v4M16 3v4" /></>,
  'moon': <><Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></>,
  'phone': <><Rect x={6} y={2} width={12} height={20} rx={3} /><Path d="M10.5 18h3" /></>,
  'megaphone': <><Path d="M3 10v4a1 1 0 0 0 1 1h3l7 5V4L7 9H4a1 1 0 0 0-1 1zM18 8.5a5 5 0 0 1 0 7M7 15l1.5 5h3" /></>,
  'call': <><Path d="M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5L16 13.5l5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z" /></>,
  'nav': <><Path d="M3 11 21 3l-8 18-2-8z" /></>,
  'ticket': <><Path d="M3 7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4zM14 6v12" strokeDasharray="0" /></>,
  'gear': <><Circle cx={12} cy={12} r={3} /><Path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.6a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.6a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z" /></>,
  'key': <><Circle cx={8} cy={15} r={4.5} /><Path d="M11.3 11.7 20 3M16 7l3 3" /></>,
  'logout': <><Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></>,
  'gift': <><Rect x={3} y={8} width={18} height={13} rx={1} /><Path d="M3 12h18M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z" /></>,
};

export function Ic({ name, color, size = 22, sw = 2.2 }: { name: IcName; color: string; size?: number; sw?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" color={color} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" {...hidden}>
      {SHAPES[name]}
    </Svg>
  );
}
