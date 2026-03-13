

## Theme Update Plan

### Goal
Shift to a darker, more modern palette with deeper blues and muted tones. Remove the colored section boxes (blue, emerald, amber, purple, indigo, slate border-left cards) and unify them with the design system's semantic tokens.

### 1. Update CSS Variables in `src/index.css`

**Light mode** — shift from the current light-blue wash to a deeper slate-blue palette:
- `--background`: deeper slate-blue (e.g. `220 20% 14%` — essentially making light mode also dark-ish, or keep it light but cooler: `215 25% 92%`)
- `--card`: slightly lighter than background
- `--primary`: deeper blue (`210 80% 45%`)
- `--muted`, `--border`, etc: cooler, more muted tones

**Dark mode** — deepen the existing dark theme further with richer blues.

Both modes get a cohesive, modern feel.

### 2. Remove Colored Section Boxes in `src/components/story/StoryBuilder.tsx`

Replace all `border-l-4 border-l-{color} bg-{color}-50/30 dark:bg-{color}-950/10` card classes with neutral styling using design tokens (e.g. just `<Card>` with default card bg, or subtle `bg-card` variants). Affected cards:
- **Step 1** (blue) — line 1376
- **Story Content** (emerald) — lines 1611, 1794
- **Acceptance Criteria** (amber) — lines 1690, 1866
- **Developer Notes** (slate) — line 1974
- **Push to ADO** (indigo) — line 2042

### 3. Remove Colored Box in `src/components/story/GovernanceEvalCard.tsx`
- Line 84: Remove `border-l-purple-500 bg-purple-50/30` styling

### 4. Update `src/components/story/GettingStartedPanel.tsx`
- Replace hardcoded `bg-blue-50`, `bg-blue-100/50`, `text-blue-600` etc. with semantic tokens (`bg-card`, `text-primary`, `border-border`)

### 5. Neutralize status cards
- `DoRStatusCard.tsx` and `RunEvaluationCard.tsx`: Keep functional color semantics (green=pass, red=fail, amber=warning) but ensure they work against the new palette

### Files Changed
1. `src/index.css` — new color variables for both light and dark
2. `src/components/story/StoryBuilder.tsx` — remove colored card borders/backgrounds (~7 locations)
3. `src/components/story/GovernanceEvalCard.tsx` — neutralize purple card
4. `src/components/story/GettingStartedPanel.tsx` — use semantic tokens
5. `src/components/story/DoRStatusCard.tsx` — minor tweaks if needed

