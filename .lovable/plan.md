

## Add "In Progress" Animation to Fix with AI

### Problem
When the user clicks "Fix with AI", the only feedback is a small spinning icon on the button and "Fixing…" text. This is easy to miss — the user needs a more prominent visual indicator that work is happening.

### Approach
Add an animated progress banner inside the `DoRStatusCard` that appears when `isFixing` is true. This will sit between the fail reasons and the button, showing a pulsing Sparkles icon with a rotating status message (similar to the existing `GeneratingOverlay` pattern but compact/inline).

### Changes

**`src/components/story/DoRStatusCard.tsx`**
- Add a `useState` + `useEffect` for rotating messages (e.g. "Rewriting acceptance criteria…", "Checking testability…", "Almost done…")
- When `isFixing` is true, render an animated banner below the fail reasons:
  - Purple/blue gradient background with subtle pulse animation
  - Sparkles icon with `animate-pulse`
  - Rotating status message with fade transition
  - Small animated dots indicator
- Keep the existing disabled button below it (with spinner) for consistency
- Import `useState`, `useEffect` from React

The banner will look like:
```text
┌─────────────────────────────────┐
│  ✨ Rewriting acceptance        │
│     criteria…                   │
│     ● ● ●                      │
└─────────────────────────────────┘
```

### Files to modify
- `src/components/story/DoRStatusCard.tsx` — add in-progress animation banner

