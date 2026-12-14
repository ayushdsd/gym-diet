# Where Icons Are Used

Quick reference for finding where each icon appears in the app.

## Tab Bar Icons (Bottom Navigation)

File: `mobile/app/(tabs)/_layout.tsx`

- **HomeIcon** - Dashboard tab (first tab)
- **GymIcon** - Your Gym tab (second tab)
- **PlusIcon** - Center FAB button (add meal)
- **ChatIcon** - AI Coach tab (fourth tab)
- **ProfileIcon** - Profile tab (fifth tab)

## Dashboard Page

File: `mobile/app/(tabs)/index.tsx`

- **FlameIcon** - Streak flame (appears multiple times)
- **LayersIcon** - Level indicator
- **StarIcon** - Streak freezes
- **TrashIcon** - Delete meal button (in meal list)

## AI Chat Page

File: `mobile/app/(tabs)/ai-chat.tsx`

- **SmileIcon** - AI avatar in header
- **SendIcon** - Send message button
- **PlusIcon** - Quick action buttons

## Gamification Profile

File: `mobile/app/(tabs)/gamification-profile.tsx`

- **FlameIcon** - Current streak
- **StarIcon** - Highest streak & freezes
- **LayersIcon** - Level badge

## Monthly Progress

File: `mobile/app/(tabs)/monthly-progress.tsx`

- **CalendarIcon** - Calendar view
- **ChartIcon** - Progress charts

## Profile Page

File: `mobile/app/(tabs)/profile.tsx`

- Various icons for settings and info

## Components

### Badge Grid
File: `mobile/components/BadgeGrid.tsx`
- Uses emoji for badge icons (not SVG)

### Level Badge
File: `mobile/components/LevelBadge.tsx`
- **LayersIcon** - Level indicator

### XP Progress Bar
File: `mobile/components/XPProgressBar.tsx`
- **StarIcon** - XP indicator

## How to Add a New Icon

1. Open `mobile/components/icons/icons.tsx`
2. Copy an existing icon function
3. Rename it (e.g., `export const MyNewIcon`)
4. Replace the SVG path
5. Import it where you need it:
   ```typescript
   import { MyNewIcon } from '../../components/icons/icons';
   ```
6. Use it:
   ```typescript
   <MyNewIcon size={24} color="#000" />
   ```

## Icon Props

All icons accept these props:

```typescript
{
  size?: number;        // Default: 24
  color?: string;       // Default: '#000'
  strokeWidth?: number; // Default: 2
  filled?: boolean;     // Default: false (only for FlameIcon and StarIcon)
}
```

## Example Usage

```typescript
// Basic usage
<HomeIcon />

// Custom size and color
<HomeIcon size={32} color="#3B82F6" />

// Filled icon
<FlameIcon filled={true} color="#F59E0B" />

// Dynamic color based on state
<ChatIcon color={isActive ? colors.primary : colors.inactive} />
```
