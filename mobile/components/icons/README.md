# Icon System

All app icons are centralized here for easy customization.

## Quick Start

1. Open `icons.tsx`
2. Find the icon you want to change
3. Replace the `<Path d="..." />` with your new SVG path
4. Save and restart app

## Where to Get Icons

- https://heroicons.com/ (best for this app)
- https://feathericons.com/
- https://lucide.dev/

## Files

- `icons.tsx` - All icon components (EDIT THIS FILE)
- `HOW_TO_CHANGE_ICONS.md` - Detailed step-by-step guide
- `Icon.tsx` - Legacy icon component (not used anymore)

## Currently Used Icons

Tab Bar:
- HomeIcon - Dashboard tab
- GymIcon - Gym tab  
- PlusIcon - Center FAB button
- ChatIcon - AI Coach tab
- ProfileIcon - Profile tab

Dashboard:
- FlameIcon - Streak indicator
- LayersIcon - Level indicator
- StarIcon - Badges and freezes
- TrashIcon - Delete meal button

AI Chat:
- SmileIcon - AI avatar
- SendIcon - Send message button

Other:
- TrophyIcon - Achievements
- CalendarIcon - Monthly progress
- ChartIcon - Progress graphs
- CheckIcon - Success states

## Example: Change Home Icon

```typescript
// In icons.tsx, find HomeIcon and replace the Path:

export const HomeIcon = ({ size = 24, color = '#000', strokeWidth = 2 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="YOUR_NEW_SVG_PATH_HERE"  // <-- Change this line
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
```

That's it! The icon will update everywhere it's used.
