

## Root Cause: Custom Prompt Is Not Injected Into LLM System Prompt

The fail-DoR presets rely on a `customPrompt` that forces subjective, untestable language. However, the `customPrompt` is never reaching the LLM.

Here is what happens:

1. The preset sends `customPrompt` in `project_settings`.
2. `sb-run` stores it as `custom_prompt: customPrompt` in `templateInputs`.
3. `fillPromptTemplate` tries to replace `{{custom_prompt}}` in the prompt template.
4. The default prompt template is just: `"Generate a user story based on the following input..."` -- it contains **no `{{custom_prompt}}` placeholder**.
5. So the custom prompt is silently dropped. The LLM never sees it.
6. The LLM generates normal, testable ACs. DoR passes.

This is confirmed by the debug payload in the network response: the system prompt contains only the default template text with JSON instructions. The fail-inducing custom prompt is absent.

### Fix

Modify `supabase/functions/sb-run/index.ts` to append the `customPrompt` directly to the system prompt when it is non-empty, **after** template filling but **before** the JSON instruction block. This ensures custom prompts work regardless of whether the prompt template contains a `{{custom_prompt}}` placeholder.

The same logic applies to `supabase/functions/sb-fix-dor/index.ts` if it also builds LLM prompts (it does for the fix/regeneration call).

### Changes

**`supabase/functions/sb-run/index.ts`** (around line 766-776):

After `fillPromptTemplate` is called and before the JSON instruction is appended, check if `customPrompt` is non-empty and was not already consumed by template substitution. If the filled prompt still does not contain the custom prompt text, append it as an additional instruction block:

```typescript
// Fill the prompt template
const filledSystemPrompt = fillPromptTemplate(promptTemplate, templateInputs);

// Append custom prompt if provided and not already in template
let systemPromptWithCustom = filledSystemPrompt;
if (customPrompt && customPrompt.trim().length > 0 && !filledSystemPrompt.includes(customPrompt.trim())) {
  systemPromptWithCustom = `${filledSystemPrompt}\n\nAdditional instructions:\n${customPrompt.trim()}`;
}

// Append JSON instruction to system prompt
const systemPromptWithJsonInstruction = `${systemPromptWithCustom}
...existing JSON instructions...`;
```

**`supabase/functions/sb-fix-dor/index.ts`**: Apply the same custom prompt injection if the fix function also receives and should honor a `customPrompt`. Need to check whether the fix function receives `customPrompt` in its request body and whether it builds LLM messages.

### Technical Details

- **Files to modify**: `supabase/functions/sb-run/index.ts`, potentially `supabase/functions/sb-fix-dor/index.ts`
- **Deploy**: Both edge functions after edit
- **No database or frontend changes needed** -- the presets already send the correct `customPrompt` values; the backend just needs to use them

### Verification

After the fix, running the "Medium - Customer Login (Fail DoR)" preset should produce subjective, untestable ACs (because the fail-inducing prompt is now actually sent to the LLM), causing the testability ratio to drop below 0.5 and DoR to fail.

