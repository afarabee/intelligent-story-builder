

## Add "(Fail DoR)" Suffix to Fail-Inducing Presets

Based on the preset IDs and descriptions, the presets expected to fail DoR are:

1. **`low-fail-dor`** — `Low - Customer Login` → `Low - Customer Login (Fail DoR)`
2. **`low-quality-notifications`** — `Low - Notifications` → `Low - Notifications (Fail DoR)`
3. **`compare_login_low`** — `Compare - Login (Low)` → `Compare - Login (Low) (Fail DoR)`

The medium presets (`medium-fail-dor` and `medium-strong-prompt`) have descriptions saying "may vary" and "tests how AI fills in gaps" — so they're borderline, not definitively fail. I'll leave those as-is unless you want them tagged too.

### File Changed
- `src/types/preset.ts` — update the `name` field on lines 112, 122, and 160.

