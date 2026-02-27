

## Fix Compare Presets & Default Mode

### Problem 1: Compare presets timeout (504)
The `sb-run` edge function processes models **sequentially** in a `for` loop (line 744). Single runs take ~30s, so two sequential calls take ~60-150s, exceeding the edge function timeout limit.

**Fix**: Refactor the model processing loop in `supabase/functions/sb-run/index.ts` to run LLM calls **in parallel** using `Promise.all`. Extract the per-model logic (lines 744-901) into an async function, then map all models through it concurrently.

### Problem 2: Default mode is 'compare'
`src/components/story/StoryBuilder.tsx` line 199 initializes `runMode` to `'compare'`. Should be `'single'`.

**Fix**: Change `useState<'single' | 'compare'>('compare')` to `useState<'single' | 'compare'>('single')`.

### Files to modify
- `supabase/functions/sb-run/index.ts` — parallelize model processing with `Promise.all`
- `src/components/story/StoryBuilder.tsx` — change default `runMode` to `'single'`

### Technical detail

In `sb-run/index.ts`, replace:
```typescript
for (let modelIndex = 0; modelIndex < effectiveModels.length; modelIndex++) {
  // ... ~160 lines of per-model logic ...
  runs.push(result);
}
```

With:
```typescript
const runPromises = effectiveModels.map(async (modelId, modelIndex) => {
  // ... same per-model logic, but returning result instead of pushing ...
  return result;
});
const runs: RunResult[] = await Promise.all(runPromises);
```

This cuts compare mode wall time roughly in half, fitting within the timeout.

