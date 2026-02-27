

## Modify Medium Compare Preset for Mixed DoR Outcome

### Problem
The medium compare preset sends the same (empty) `customPrompt` to both models, so both produce normal testable ACs and both pass DoR. We need one model to fail.

### Approach
Add `perModelCustomPrompts` support so different models can receive different custom prompts in a single compare run.

### Changes

**1. `src/types/preset.ts`**
- Add `perModelCustomPrompts?: Record<string, string>` to the `Preset` interface.
- Update `compare_login_medium` preset: assign the existing fail-inducing prompt (the one used by other fail presets) to `'google:gemini-2.5-flash-lite'` only. Leave GPT without a custom prompt so it generates normal testable ACs.
- Update preset name/description to reflect "Mixed DoR" expected outcome.

**2. `src/components/story/StoryBuilder.tsx`**
- In both the manual generation request (line ~402) and the preset run request (line ~765), pass `perModelCustomPrompts` from the preset through `project_settings`.

**3. `supabase/functions/sb-run/index.ts`**
- Parse `perModelCustomPrompts` from `project_settings` (line ~656 area).
- Inside the per-model `map` callback (line ~742), resolve the effective custom prompt: `perModelCustomPrompts[modelId] ?? customPrompt`.
- Use that effective value for both the `templateInputs.custom_prompt` and the append-if-missing logic.

### Technical Detail

In `sb-run/index.ts`, within the parallel model processing:

```typescript
// At request parsing (~line 656):
const perModelCustomPrompts: Record<string, string> =
  project_settings?.perModelCustomPrompts || {};

// Inside effectiveModels.map (~line 742):
const effectiveCustomPrompt = perModelCustomPrompts[modelId] ?? customPrompt;
// Then use effectiveCustomPrompt everywhere customPrompt was used
```

The updated preset:

```typescript
{
  id: 'compare_login_medium',
  name: 'Compare - Login (Medium, Mixed DoR)',
  description: 'Side-by-side: GPT passes DoR with testable ACs, Gemini fails DoR due to untestable ACs.',
  rawInput: `We need login functionality for users. ...`,
  customPrompt: '',
  perModelCustomPrompts: {
    'google:gemini-2.5-flash-lite': '<fail-inducing prompt>'
  },
  mode: 'compare',
  models: ['openai:gpt-5-nano', 'google:gemini-2.5-flash-lite'],
}
```

### Files to modify
- `src/types/preset.ts` — add field + update preset
- `src/components/story/StoryBuilder.tsx` — pass `perModelCustomPrompts` in request body
- `supabase/functions/sb-run/index.ts` — resolve per-model custom prompt
- Deploy `sb-run` after edit

