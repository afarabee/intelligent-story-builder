import { useState, useMemo, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Link2,
} from "lucide-react";
import { toast } from "sonner";
import { ETHOS_EPICS } from "./Builder";

// LOCAL DEV ONLY — direct OpenAI call from frontend.
// For production, replace with supabase.functions.invoke('sb-feature-decompose').
const FEATURE_SCHEMA = {
  type: "function",
  function: {
    name: "build_feature",
    description:
      "Build a single Feature spec from raw requirements data. Produces: feature name, REQ IDs included, rationale, acceptance criteria, personas affected, requirement tags extracted from input, DOR checklist at feature level, too-big flag if input exceeds one feature, anomalies, blockers.",
    parameters: {
      type: "object",
      properties: {
        feature: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description:
                "Feature name — smallest unit the COO would describe in one sentence to her board. Must pass the board-sentence test.",
            },
            rationale: { type: "string", description: "Why these REQs belong together as one feature" },
            req_ids: {
              type: "array",
              items: { type: "string" },
              description:
                "REQ IDs from the input that make up this feature. Use the exact REQ IDs as written in the input.",
            },
            acceptance_criteria: {
              type: "array",
              items: { type: "string" },
              description:
                "3-7 testable acceptance criteria. Each AC must be specific and verifiable. Use patterns like 'When X, the system Y' or 'Given X, the user can Y'.",
            },
            personas_affected: {
              type: "array",
              items: { type: "string" },
              description: "Personas that interact with or are affected by this feature",
            },
            risk_flag: {
              type: "string",
              description:
                "Optional. Political, clinical, or technical sensitivity. Leave empty if none.",
            },
            too_big_flag: {
              type: "boolean",
              description:
                "Set true if the input clearly contains more than one coherent feature's worth of work (e.g., spans multiple workflow steps, has 13+ reqs, or describes capabilities that should be split). The COO needs to know if you're being asked to spec something that's actually an Epic in disguise.",
            },
            too_big_reason: {
              type: "string",
              description:
                "If too_big_flag is true, explain specifically what suggests this is more than one feature. Empty otherwise.",
            },
          },
          required: [
            "name",
            "rationale",
            "req_ids",
            "acceptance_criteria",
            "personas_affected",
            "too_big_flag",
            "too_big_reason",
          ],
        },
        requirement_tags: {
          type: "array",
          items: {
            type: "object",
            properties: {
              req_id: { type: "string" },
              tag: {
                type: "string",
                enum: ["must", "nice", "untagged"],
                description:
                  "Read from input. N or 'must-have' → must; Y or 'nice-to-have' → nice; missing → untagged. Do not infer.",
              },
            },
            required: ["req_id", "tag"],
          },
        },
        input_reqs: {
          type: "array",
          items: { type: "string" },
          description:
            "Every REQ ID found in the input, exactly as written. Used for completeness checks.",
        },
        dor_checklist: {
          type: "array",
          items: {
            type: "object",
            properties: {
              criterion: { type: "string" },
              met: { type: "boolean" },
              gap: { type: "string" },
            },
            required: ["criterion", "met", "gap"],
          },
          description:
            "Feature-level DOR. Use exactly these 7 criteria: (1) Feature name passes board-sentence test, (2) 3-12 requirements grouped, (3) All requirements tagged must/nice (or untagged flagged), (4) At least 3 testable acceptance criteria, (5) Personas affected enumerated, (6) Risk or stakeholder sensitivity flagged where applicable, (7) Scope clearly bounded (not too-big).",
        },
        anomalies: {
          type: "array",
          items: { type: "string" },
          description:
            "Judgment-call issues: REQs that seem out of place for this feature, REQs whose descriptions don't fit the feature's purpose, missing acceptance criteria coverage.",
        },
        blockers: {
          type: "array",
          items: { type: "string" },
          description:
            "What must be resolved before this Feature can ship: undefined values, missing tags, open decisions, unresolved cross-feature dependencies.",
        },
      },
      required: ["feature", "requirement_tags", "input_reqs", "dor_checklist", "anomalies", "blockers"],
    },
  },
};

const SYSTEM_PROMPT = `You are a senior product manager assistant. Your job: take raw requirements data and produce a single coherent Feature spec, ready for Definition of Ready review and downstream user-story generation.

YOUR SCOPE:
- Identify the feature: name it (board-sentence test), describe its rationale, list its REQs.
- Write 3-7 testable acceptance criteria. Each AC must be specific enough to write a test against.
- Identify personas affected and stakeholder/clinical risk flags.
- Extract requirement_tags from the input (must/nice/untagged). Do NOT infer tags — read them from the input.
- List input_reqs — every REQ ID in the input, even if some don't belong in this feature.
- Assess DOR against 7 criteria.
- Flag too_big_flag if the input contains more than one coherent feature's worth of work.

NOT YOUR SCOPE (client computes):
- must_count / nice_count
- Cleavage class
- T-shirt size

CORE PRINCIPLES:
1. SINGLE FEATURE. Build ONE feature. If input clearly spans multiple features, set too_big_flag=true with a specific reason. Still produce your best single-feature attempt.
2. BOARD-SENTENCE TEST. The feature name must be something the COO would describe in one sentence. "Worksheet uploads and template library" passes. "Clinical documentation" fails (too broad).
3. TESTABLE AC. Each acceptance criterion must be specific and verifiable. "When the therapist submits a weekly Do-Loop with all six sections complete, the supervisor receives a notification within 24 hours" — testable. "The Do-Loop is easy to use" — not testable.
4. TAG EXTRACTION, NOT INFERENCE. Read must/nice tags from the input as written. Don't change them based on your judgment.

TOO-BIG SIGNALS (set too_big_flag=true if you see these):
- 13+ REQs that all seem distinct
- REQs that span multiple workflow stages (e.g., intake AND discharge)
- Multiple coherent sub-groups that don't share a single purpose
- Input that reads like an Epic brief (has goal, non-goals, personas section, etc.)

ANOMALIES AND BLOCKERS:
- Anomalies: REQs that don't fit, missing AC coverage, ambiguous scope
- Blockers: missing tags, undefined values, unresolved dependencies

Be specific. Reference exact REQ IDs. Don't invent reqs not in the input.`;

async function callOpenAIDirect(briefText: string, parentEpic: string | null, apiKey: string) {
  const epicContext = parentEpic
    ? `\n\nParent Epic: ${parentEpic}. Generate this Feature in the context of that Epic.`
    : "\n\nThis is a standalone Feature (no parent Epic specified).";

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Build a single Feature spec from this raw requirements data.${epicContext}\n\n---\n\n${briefText}`,
        },
      ],
      tools: [FEATURE_SCHEMA],
      tool_choice: { type: "function", function: { name: "build_feature" } },
    }),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI ${response.status}: ${errText.slice(0, 200)}`);
  }
  const result = await response.json();
  const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
  if (!toolCall?.function?.arguments) throw new Error("OpenAI returned no tool call");
  return JSON.parse(toolCall.function.arguments);
}

// Types
type DorCriterion = { criterion: string; met: boolean; gap: string };
type ReqTag = "must" | "nice" | "untagged";
type RequirementTagEntry = { req_id: string; tag: ReqTag };

type FeatureRaw = {
  feature: {
    name: string;
    rationale: string;
    req_ids: string[];
    acceptance_criteria: string[];
    personas_affected: string[];
    risk_flag?: string;
    too_big_flag: boolean;
    too_big_reason: string;
  };
  requirement_tags: RequirementTagEntry[];
  input_reqs: string[];
  dor_checklist: DorCriterion[];
  anomalies: string[];
  blockers: string[];
};

// Client-side computation
function classifyFeature(featureReqs: string[], tags: Map<string, ReqTag>) {
  let must = 0;
  let nice = 0;
  let untagged = 0;
  for (const reqId of featureReqs) {
    const tag = tags.get(reqId) ?? "untagged";
    if (tag === "must") must++;
    else if (tag === "nice") nice++;
    else untagged++;
  }
  const effectiveMust = must + untagged;
  let cleavage_class: "Core" | "Enhanced" | "Cuttable" | "Partial";
  if (effectiveMust === 0 && nice > 0) cleavage_class = "Cuttable";
  else if (nice === 0 && effectiveMust > 0) cleavage_class = "Core";
  else if (effectiveMust >= nice * 2) cleavage_class = "Partial";
  else cleavage_class = "Enhanced";
  return { must, nice, untagged, cleavage_class };
}

function tshirtSize(reqCount: number) {
  if (reqCount <= 4) return "S";
  if (reqCount <= 8) return "M";
  if (reqCount <= 12) return "L";
  return "XL";
}

const FeatureBuilder = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const navState = (location.state ?? {}) as { input?: string; parentEpicId?: string | null };

  const [rawInput, setRawInput] = useState(navState.input ?? "");
  const [parentEpicId, setParentEpicId] = useState<string>(navState.parentEpicId ?? "none");
  const [loading, setLoading] = useState(false);
  const [raw, setRaw] = useState<FeatureRaw | null>(null);

  // Auto-trigger analysis when arriving with state
  useEffect(() => {
    if (navState.input && navState.input.trim().length >= 100 && !raw) {
      handleAnalyze(navState.input, navState.parentEpicId ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parentEpicName = useMemo(() => {
    if (parentEpicId === "none") return null;
    return ETHOS_EPICS.find((e) => e.id === parentEpicId)?.name ?? null;
  }, [parentEpicId]);

  const computed = useMemo(() => {
    if (!raw) return null;
    const tagMap = new Map<string, ReqTag>(
      raw.requirement_tags.map((e) => [e.req_id, e.tag]),
    );
    const classification = classifyFeature(raw.feature.req_ids, tagMap);
    const reqCount = raw.feature.req_ids.length;
    const size = tshirtSize(reqCount);
    const tooBigByCount = reqCount > 12;
    const tooBig = raw.feature.too_big_flag || tooBigByCount;
    const untaggedInFeature = raw.feature.req_ids.filter(
      (r) => (tagMap.get(r) ?? "untagged") === "untagged",
    );
    return {
      ...classification,
      size,
      tooBig,
      tooBigByCount,
      untaggedInFeature,
    };
  }, [raw]);

  async function handleAnalyze(inputOverride?: string, parentOverride?: string | null) {
    const input = inputOverride ?? rawInput;
    const parent = parentOverride ?? (parentEpicId === "none" ? null : parentEpicId);

    if (input.trim().length < 100) {
      toast.error("Paste at least 100 characters of raw requirements data");
      return;
    }
    const apiKey = import.meta.env.VITE_OPENAI_API_KEY as string | undefined;
    if (!apiKey) {
      toast.error("Missing VITE_OPENAI_API_KEY in .env");
      return;
    }
    const parentEpicForPrompt = parent
      ? ETHOS_EPICS.find((e) => e.id === parent)?.name ?? null
      : null;

    setLoading(true);
    setRaw(null);
    try {
      const data = await callOpenAIDirect(input, parentEpicForPrompt, apiKey);
      setRaw(data as FeatureRaw);
      toast.success("Feature built");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Unexpected error — check console");
    } finally {
      setLoading(false);
    }
  }

  function handleDecomposeToStories() {
    if (!raw) return;
    // Pass feature context to Story Generator via location state.
    navigate("/", {
      state: {
        rawInput: `Feature: ${raw.feature.name}\n\nRationale: ${raw.feature.rationale}\n\nAcceptance Criteria:\n${raw.feature.acceptance_criteria.map((ac, i) => `${i + 1}. ${ac}`).join("\n")}\n\nREQ IDs: ${raw.feature.req_ids.join(", ")}`,
        featureContext: {
          name: raw.feature.name,
          parentEpicId: parentEpicId === "none" ? null : parentEpicId,
          parentEpicName,
          req_ids: raw.feature.req_ids,
          acceptance_criteria: raw.feature.acceptance_criteria,
        },
      },
    });
  }

  const dorMetCount = raw?.dor_checklist.filter((c) => c.met).length ?? 0;
  const dorTotal = raw?.dor_checklist.length ?? 0;
  const dorAtReady = dorTotal > 0 && dorMetCount === dorTotal;

  return (
    <AppLayout>
      <div className="container mx-auto max-w-6xl py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Feature Builder</h1>
          <p className="text-muted-foreground mt-1">
            Build a single Feature spec from raw requirements. DOR-gated. Handoff to user stories.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="parent-epic" className="text-sm font-medium mb-2 block">
                Parent Epic (optional)
              </Label>
              <Select value={parentEpicId} onValueChange={setParentEpicId} disabled={loading}>
                <SelectTrigger id="parent-epic" className="w-full md:w-[400px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None — standalone Feature</SelectItem>
                  {ETHOS_EPICS.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="raw-input" className="text-sm font-medium mb-2 block">
                Raw requirements data
              </Label>
              <Textarea
                id="raw-input"
                placeholder="Paste the requirements that make up this feature — REQ IDs, descriptions, must/nice tags if known..."
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                className="min-h-[200px] font-mono text-sm"
                disabled={loading}
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {rawInput.length.toLocaleString()} chars
              </span>
              <Button
                onClick={() => handleAnalyze()}
                disabled={loading || rawInput.trim().length < 100}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Building...
                  </>
                ) : (
                  "Build Feature"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {raw && computed && (
          <>
            {/* Too-big warning */}
            {computed.tooBig && (
              <Card className="border-amber-500 bg-amber-50">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-amber-900 mb-1">
                        This may be more than one feature
                      </h3>
                      <p className="text-sm text-amber-800">
                        {raw.feature.too_big_flag && raw.feature.too_big_reason}
                        {raw.feature.too_big_flag && computed.tooBigByCount && " "}
                        {computed.tooBigByCount &&
                          `Auto-detected: ${raw.feature.req_ids.length} reqs exceed the 12-req soft cap.`}
                      </p>
                      <p className="text-sm text-amber-800 mt-2">
                        Consider running this through{" "}
                        <button
                          className="underline font-medium"
                          onClick={() => navigate("/builder")}
                        >
                          Epic mode
                        </button>{" "}
                        instead, which will decompose into multiple features with a cut menu.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Feature spec */}
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{raw.feature.name}</CardTitle>
                    {parentEpicName && (
                      <div className="flex items-center gap-1 mt-1 text-sm text-muted-foreground">
                        <Link2 className="h-3 w-3" />
                        {parentEpicName}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Size {computed.size}</Badge>
                    <Badge
                      variant={
                        computed.cleavage_class === "Core"
                          ? "default"
                          : computed.cleavage_class === "Cuttable"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {computed.cleavage_class}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Rationale
                  </h3>
                  <p className="text-sm">{raw.feature.rationale}</p>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Requirements ({raw.feature.req_ids.length}) — {computed.must}M /{" "}
                    {computed.nice}N
                    {computed.untagged > 0 && ` / ${computed.untagged}U`}
                  </h3>
                  <p className="text-xs font-mono text-muted-foreground">
                    {raw.feature.req_ids.join(", ")}
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Acceptance Criteria
                  </h3>
                  <ol className="list-decimal list-inside text-sm space-y-1">
                    {raw.feature.acceptance_criteria.map((ac, i) => (
                      <li key={i}>{ac}</li>
                    ))}
                  </ol>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Personas Affected
                  </h3>
                  <p className="text-sm">{raw.feature.personas_affected.join(", ")}</p>
                </div>

                {raw.feature.risk_flag && (
                  <div className="flex items-start gap-2 p-3 rounded-md bg-amber-50 border border-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-900">{raw.feature.risk_flag}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Feature DOR */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Feature Definition of Ready</CardTitle>
                  <Badge variant={dorAtReady ? "default" : "outline"}>
                    {dorMetCount} / {dorTotal} {dorAtReady ? "— Ready" : "— Gaps"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {raw.dor_checklist.map((c, i) => (
                    <li key={i} className="flex items-start gap-2">
                      {c.met ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1">
                        <p className="font-medium text-sm">{c.criterion}</p>
                        {!c.met && c.gap && (
                          <p className="text-xs text-muted-foreground mt-0.5">{c.gap}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Decompose to Stories */}
            <Card className="border-primary bg-primary/5">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-semibold mb-1">Ready to write stories?</h3>
                    <p className="text-sm text-muted-foreground">
                      Hand this Feature off to the Story Builder. Feature name, AC, and REQs will be
                      carried forward as context.
                    </p>
                  </div>
                  <Button onClick={handleDecomposeToStories}>
                    Decompose into User Stories
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Anomalies + Blockers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    Anomalies
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {raw.anomalies.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None detected.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {raw.anomalies.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <XCircle className="h-5 w-5 text-red-600" />
                    Blockers
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {raw.blockers.length === 0 && computed.untaggedInFeature.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {raw.blockers.map((b, i) => (
                        <li key={`llm-${i}`}>{b}</li>
                      ))}
                      {computed.untaggedInFeature.length > 0 && (
                        <li className="text-amber-700">
                          {computed.untaggedInFeature.length} REQ
                          {computed.untaggedInFeature.length === 1 ? "" : "s"} in this feature
                          missing must/nice tag:{" "}
                          <span className="font-mono text-xs">
                            {computed.untaggedInFeature.join(", ")}
                          </span>
                        </li>
                      )}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
};

export default FeatureBuilder;
