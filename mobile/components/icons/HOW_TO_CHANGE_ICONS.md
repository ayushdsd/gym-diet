# How to Change Icons - Super Easy Guide

## Step 1: Find an Icon You Like

Go to one of these websites:
- https://heroicons.com/ (recommended)
- https://feathericons.com/
- https://lucide.dev/

## Step 2: Copy the SVG Code

1. Click on the icon you want
2. Copy the SVG code (usually shows when you click)
3. Look for the `<path d="..." />` part

Example SVG you might see:
```html
<svg>
  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
  <polyline points="9 22 9 12 15 12 15 22"></polyline>
</svg>
```

## Step 3: Replace in icons.tsx

1. Open `mobile/components/icons/icons.tsx`
2. Find the icon you want to change (e.g., `HomeIcon`)
3. Replace the `<Path d="..." />` with your new path

Before:
```typescript
export const HomeIcon = ({ size = 24, color = '#000', strokeWidth = 2 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 9L12 2L21 9V20C21 20.5304..."  // OLD PATH
      stroke={color}
      strokeWidth={strokeWidth}
    />
  </Svg>
);
```

After:
```typescript
export const HomeIcon = ({ size = 24, color = '#000', strokeWidth = 2 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"  // NEW PATH
      stroke={color}
      strokeWidth={strokeWidth}
    />
  </Svg>
);
```

## Step 4: Save and Test

1. Save the file
2. Restart your Expo app: `npx expo start --clear`
3. Check if the icon looks good

## Available Icons to Change

| Icon Name | Where It's Used |
|-----------|----------------|
| `HomeIcon` | Bottom tab - Home |
| `ChatIcon` | Bottom tab - AI Chat |
| `AddMealIcon` | Bottom tab - Log Meal |
| `TrophyIcon` | Bottom tab - Gamification |
| `CalendarIcon` | Bottom tab - Monthly Progress |
| `GymIcon` | Bottom tab - Gym |
| `ProfileIcon` | Bottom tab - Profile |
| `FlameIcon` | Streak indicator |
| `LayersIcon` | Level indicator |
| `StarIcon` | Badges, freezes |
| `TrashIcon` | Delete button |
| `SendIcon` | Send message button |
| `SmileIcon` | AI avatar |
| `PlusIcon` | Add buttons |
| `ChartIcon` | Progress charts |
| `CheckIcon` | Success indicators |

## Tips

- Keep `viewBox="0 0 24 24"` the same
- Keep `stroke={color}` to maintain dynamic coloring
- Keep `strokeWidth={strokeWidth}` for consistent thickness
- If icon looks weird, try adjusting the viewBox to match the original SVG

## Need Help?

If an icon doesn't look right:
1. Check if the original SVG has a different viewBox (like "0 0 16 16")
2. Make sure you copied the complete path
3. Try a different icon from the website

## Example: Changing Home Icon to a House

1. Go to heroicons.com
2. Search for "home"
3. Click on the icon
4. Copy: `M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25`
5. Replace in `HomeIcon` function
6. Done!
