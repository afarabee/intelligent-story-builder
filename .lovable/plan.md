

## Problem

The app background, Step 1 card, and inner sections all use nearly identical light grey/white tones, creating a flat, washed-out appearance with no visual hierarchy.

## Plan

### 1. Darken the app background (index.css)
- Change `--background` in light mode from `209 40% 96%` to something noticeably darker like `210 20% 90%` — a cool grey that pushes cards forward visually.
- Adjust dark mode `--background` similarly for contrast.

### 2. Make cards pop with a white background + stronger shadow
- Change `--card` in light mode from `210 40% 98%` to pure white `0 0% 100%` so cards clearly float above the darker background.
- Increase the default card shadow from `shadow-sm` to `shadow-md` in `card.tsx`.

### 3. Give the Step 1 card a stronger visual identity (StoryBuilder.tsx)
- Replace the subtle `bg-blue-50/30` with a solid white background + a more prominent left border and elevated shadow: `bg-white dark:bg-slate-900 shadow-md`.

### 4. Add depth to the upload zone (StoryBuilder.tsx)
- Change the dashed upload area from `border-muted` to `border-blue-300 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/20` so it reads as a distinct drop zone.

### 5. Add depth to the mode/model config bar (StoryBuilder.tsx)
- Change `bg-muted/30` to `bg-white dark:bg-slate-800 shadow-sm border-blue-200 dark:border-blue-800` to separate it from the card body.

### Files changed
- `src/index.css` — background and card CSS variables
- `src/components/ui/card.tsx` — default shadow upgrade
- `src/components/story/StoryBuilder.tsx` — Step 1 card, upload zone, and mode bar styling

