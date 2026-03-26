

## Update Tip Box Styling

**Change**: Update the tip line in `src/components/story/GettingStartedPanel.tsx` (line 83) to use a light yellow background with a matching border to make it stand out as its own distinct box.

**Current**: `bg-accent` with muted foreground text
**New**: Light yellow background (`bg-amber-50 dark:bg-amber-900/20`), amber border (`border border-amber-200 dark:border-amber-700`), amber-tinted text (`text-amber-800 dark:text-amber-200`), with padding and rounded corners.

### File
- `src/components/story/GettingStartedPanel.tsx` — line 83: replace classes on the tip `<p>` tag.

