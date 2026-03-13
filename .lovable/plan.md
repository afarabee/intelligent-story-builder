

## Fix: One Pass + One Fail DoR Preset Per Complexity Tier

### Current State
- **High**: 2 pass presets, 0 fail — missing a fail
- **Medium**: 2 borderline presets, 0 explicit fail — missing a fail
- **Low**: 2 fail presets — one too many

### Proposed Changes in `src/types/preset.ts`

1. **Convert `high-quality-refund`** → **`high-fail-dor`**: Replace the second high-quality pass preset with a high-complexity fail scenario. Use a vague, bloated input that sounds sophisticated but lacks testable criteria (e.g., "Build a comprehensive enterprise authentication system that handles everything securely and efficiently").
   - Rename to `High - Enterprise Auth (Fail DoR)`

2. **Convert `medium-strong-prompt`** → **`medium-fail-dor-notifications`**: Replace the second medium preset with an explicit medium-tier fail scenario. Use a moderately vague input (e.g., "Set up notifications for the app so users get updates about important things").
   - Rename to `Medium - Notifications (Fail DoR)`
   - Update the existing `medium-fail-dor` to `Medium - Customer Login` (pass scenario, keep current input which is borderline-pass quality)

3. **Remove `low-quality-notifications`**: Keep only `low-fail-dor` as the single low fail preset. Repurpose the notifications concept into the medium fail slot above.

### Result: 6 Single-Mode Presets
| Tier | Pass | Fail DoR |
|------|------|----------|
| High | High - Customer Login | High - Enterprise Auth (Fail DoR) |
| Medium | Medium - Customer Login | Medium - Notifications (Fail DoR) |
| Low | Low - Customer Login (Fail DoR) | *(removed duplicate)* |

Wait — that leaves Low with only 1 preset (fail) and no pass. Let me reconsider.

### Revised Structure: 1 Pass + 1 Fail per tier = 6 presets

| Tier | Pass | Fail DoR |
|------|------|----------|
| High | High - Customer Login | High - Refund Request (Fail DoR) |
| Medium | Medium - Customer Login | Medium - Notifications (Fail DoR) |
| Low | Low - Notifications | Low - Customer Login (Fail DoR) |

Changes:
1. **`high-quality-refund`** → rewrite input to be vague/fail-inducing, rename to `High - Refund Request (Fail DoR)`
2. **`medium-fail-dor`** → keep as pass, remove "(Fail DoR)" concern, keep name `Medium - Customer Login`
3. **`medium-strong-prompt`** → rewrite as fail-inducing notifications input, rename to `Medium - Notifications (Fail DoR)`, new id `medium-fail-dor-notifications`
4. **`low-fail-dor`** → keep as-is: `Low - Customer Login (Fail DoR)`
5. **`low-quality-notifications`** → rewrite as a pass-quality low-tier input, rename to `Low - Notifications`, remove "(Fail DoR)"

Compare presets stay unchanged (3 presets).

### File Changed
- `src/types/preset.ts` — restructure names, descriptions, and raw inputs for 5 of the 6 single-mode presets

