

## Redesign: Governance Evaluation Card

### Overview
Replace the current flat `RunEvaluationCard` with a rich, side-by-side layout where Acceptance Criteria sits on the left (~60%) and a new Governance Evaluation card sits on the right (~40%). The new eval card includes a progress bar, pass/fail status, expandable dimension rows, AC-level issue callouts, an "Improve Weak Criteria" button, iteration metadata, and a three-dot options menu.

### Layout Change

Currently in both the **single-run view** (lines ~1670-1823) and the **editing-from-compare view** (lines ~1498-1667), the Acceptance Criteria section lives inside the "User Story Details" card, with `DoRStatusCard` and `RunEvaluationCard` stacked below as separate cards.

**New layout**: Extract the Acceptance Criteria block out of the main card and place it in a 60/40 grid alongside the new eval card:

```text
+------------------------------------------+
| User Story Details Card                  |
| (Title, Description, Story Points)       |
+------------------------------------------+
|                                          |
| +--- 60% --------+ +--- 40% ----------+ |
| | Acceptance      | | Governance       | |
| | Criteria        | | Evaluation       | |
| | (editable list) | | - Overall score  | |
| |                 | | - Pass/Fail      | |
| |                 | | - Dimensions     | |
| |                 | | - AC Issues      | |
| |                 | | - Improve btn    | |
| |                 | | - Iteration info | |
| +-----------------+ +------------------+ |
+------------------------------------------+
| DoR Status Card                          |
+------------------------------------------+
```

### New Component: `GovernanceEvalCard`

Create `src/components/story/GovernanceEvalCard.tsx` to replace `RunEvaluationCard` in the single-run and editing-from-compare views.

**Props:**
- `evalResult: EvalResult` (same interface as today)
- `dor: { passed: boolean; iterations: number; fail_reasons: string[] }`
- `acceptanceCriteria: string[]` (to generate AC-specific callout text)
- `onImproveWeakCriteria?: () => void`
- `onMenuAction?: (action: string) => void` (for three-dot menu)

**Internal structure:**

1. **Header row**: "Governance Evaluation" title on the left, three-dot `MoreVertical` icon button on the right (dropdown with placeholder options like "Export Report", "View Raw Scores", "Reset Evaluation").

2. **Overall Readiness score**: Display `evalResult.overall / 5` with a `Progress` bar. Bar color: green (`bg-green-500`) if `!evalResult.needs_review`, amber/orange (`bg-amber-500`) if `needs_review`.

3. **Status line**: 
   - If passed (`!needs_review`): Green `CheckCircle2` icon + "Passed" text.
   - If not ready (`needs_review`): Red `AlertCircle` icon + "Not Ready" + short summary derived from flags/explanations (e.g., "2 criteria need measurable outcomes").

4. **Dimension rows**: Each of the 5 dimensions (Clarity, Testability, Completeness, Scope, Consistency) rendered as a collapsible row:
   - Dimension name (capitalized, replace underscores)
   - Colored status badge based on score:
     - Score >= 4.5: green "Excellent"
     - Score >= 3.5: amber "Good"  
     - Score >= 2.5: amber "Review"
     - Score < 2.5: red "Needs Work"
   - Chevron icon that expands to show flag explanations for that dimension

5. **AC-level issue callouts**: For each index in `unclear_ac_indices`, render a row with a red `AlertTriangle` icon and text like "AC #1. {explanation from flags/explanations}". If no specific explanation exists, use a generic message based on the flag type.

6. **"Improve Weak Criteria" button**: Full-width, blue variant (`className="w-full bg-blue-600 hover:bg-blue-700 text-white"`). Calls `onImproveWeakCriteria`.

7. **Iteration metadata**: Small muted text below the button: "(Iteration: {dor.iterations} - Last score: {evalResult.overall})"

### Changes to `StoryBuilder.tsx`

**Single-run view** (around lines 1670-1823):
- Move the Acceptance Criteria `<div>` block out of the "User Story Details" Card.
- Place it in a `grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-4` layout alongside `GovernanceEvalCard`.
- Remove the standalone `<RunEvaluationCard>` call (line 1823).
- Keep `DoRStatusCard` below the grid as before.

**Editing-from-compare view** (around lines 1498-1667):
- Same restructuring: extract Acceptance Criteria, pair it with `GovernanceEvalCard` in a 60/40 grid.
- Remove the standalone `<RunEvaluationCard>` call (line 1664).

### Changes to `ComparePanel.tsx`

Keep `ComparePanel` using the existing `RunEvaluationCard` for the compare view since space is limited in side-by-side comparison cards. The redesign only applies to the detailed single-run and edit views.

### Technical Details

**Files to create:**
- `src/components/story/GovernanceEvalCard.tsx` - New component

**Files to modify:**
- `src/components/story/StoryBuilder.tsx` - Restructure single-run and edit-from-compare layouts to use the 60/40 grid with GovernanceEvalCard
- `src/index.css` - Add a custom progress bar color utility if needed for the amber/green conditional coloring

**No new dependencies needed.** Uses existing Radix primitives (Collapsible, DropdownMenu, Progress) and Lucide icons.

