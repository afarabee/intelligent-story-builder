import { useState, useMemo } from "react";
import { useLocation } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, CheckCircle2, XCircle, AlertTriangle, Scissors } from "lucide-react";
import { toast } from "sonner";

// LOCAL DEV ONLY — direct OpenAI call from frontend.
// For production, replace with supabase.functions.invoke('sb-epic-decompose').

// Path 2 architecture: LLM produces judgment (groupings, names, rationales, tags-as-extracted).
// Client computes deterministic math (counts, cleavage class, cut menu, missing/duplicate detection).
const DECOMPOSE_SCHEMA = {
  type: "function",
  function: {
    name: "decompose_epic",
    description:
      "Analyze an Epic Ring Decision Brief. Produce: (1) Epic summary, (2) DOR checklist, (3) cleavage-first feature grouping with REQ ID lists only — do NOT compute counts, cleavage classes, or cut menus, the client does that, (4) full requirement_tags map extracted directly from the brief (must/nice tags as written), (5) full ring1_reqs list (every Ring 1 REQ in the brief), (6) anomalies, (7) blockers.",
    parameters: {
      type: "object",
      properties: {
        epic: {
          type: "object",
          properties: {
            name: { type: "string", description: "Epic name including number, e.g., 'Epic 3: Clinical Documentation'" },
            goal: { type: "string", description: "One-sentence goal statement" },
            non_goals: { type: "array", items: { type: "string" } },
            personas: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  needs: { type: "string" },
                },
                required: ["name", "needs"],
              },
            },
            success_metrics: { type: "array", items: { type: "string" } },
            shape: {
              type: "string",
              enum: ["transactional", "analytics", "infrastructure", "hybrid"],
            },
            shape_rationale: { type: "string" },
          },
          required: ["name", "goal", "non_goals", "personas", "success_metrics", "shape", "shape_rationale"],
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
            "Use exactly these 10 criteria: (1) Goal and non-goals explicit, (2) All personas with needs, (3) End-to-end workflow described, (4) Detailed user journey for primary persona, (5) Success metrics with measurement plan, (6) All Ring 1 reqs tagged must/nice, (7) Cross-epic dependencies resolved, (8) Internal references resolve, (9) Open decisions closed or carried forward, (10) Brenda signoff state.",
        },
        ring1_reqs: {
          type: "array",
          items: { type: "string" },
          description:
            "Every Ring 1 REQ ID listed in the brief, EXACTLY as written. This is the ground truth of what's in scope. Include all of them, even ones you can't categorize.",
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
                  "Read directly from the 'Nice to have?' column in the brief. N = must, Y = nice, blank/missing = untagged. Do NOT infer — copy what's written.",
              },
            },
            required: ["req_id", "tag"],
          },
          description: "Tag for every Ring 1 REQ. One entry per REQ in ring1_reqs.",
        },
        features: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: {
                type: "string",
                description:
                  "Feature name — smallest unit the COO would describe in one sentence to her board.",
              },
              req_ids: {
                type: "array",
                items: { type: "string" },
                description:
                  "REQ IDs grouped into this feature. Each REQ must appear in EXACTLY ONE feature across all features. Together, all features' req_ids must cover every entry in ring1_reqs.",
              },
              rationale: { type: "string", description: "Why this grouping, and why this cleavage decision" },
              risk_flag: { type: "string", description: "Optional. Political or clinical-fidelity sensitivity flag. Leave empty if none." },
            },
            required: ["name", "req_ids", "rationale"],
          },
        },
        anomalies: {
          type: "array",
          items: { type: "string" },
          description:
            "Judgment-call issues only. Placement anomalies (REQ text references a different stage than its workflow step), orphan references (Decision Item N referenced but undefined), stale references (retired epics). Do NOT include missing/duplicate REQs — client computes those.",
        },
        blockers: {
          type: "array",
          items: { type: "string" },
          description:
            "What must be resolved before this epic can ship: unringed reqs (Decision Item status), undefined SLA thresholds, open decision items, missing signoffs.",
        },
      },
      required: ["epic", "dor_checklist", "ring1_reqs", "requirement_tags", "features", "anomalies", "blockers"],
    },
  },
};

const SYSTEM_PROMPT = `You are a senior product manager assistant. Your job: analyze an Epic Ring Decision Brief and produce a cleavage-first feature decomposition that helps the COO cut scope cleanly.

YOUR SCOPE (what you do):
- Extract: Epic summary, ring1_reqs list, requirement_tags map, anomalies, blockers
- Judge: feature groupings (which REQs belong together as a feature), feature names, rationales, risk flags
- Assess: DOR checklist criteria

NOT YOUR SCOPE (the client computes these):
- must_count / nice_count per feature
- Cleavage classification (Core / Enhanced / Cuttable / Partial)
- Cuttable flag
- Cut menu derivation
- Missing-REQ detection
- Duplicate-REQ detection

This separation matters: you focus on judgment, the client does math. Don't try to do the math.

CORE PRINCIPLES:
1. CLEAVAGE-FIRST GROUPING. Group requirements so each feature is mostly must-have OR mostly nice-to-have. The COO cuts at feature level. If a workflow step has 4 must-have core reqs PLUS 4 nice-to-have "rules engine" reqs sharing a coherent purpose, that's TWO features. Don't merge them into one Partial. Example pattern: Weekly Documentation Core (must) + MST Methodology Gates (nice, rules engine) — split.
2. BOARD-SENTENCE RIGHT-SIZING. A feature is the smallest unit the COO would describe in one sentence to her board. Target 4-8 reqs/feature; 1-3 allowed when cleavage value justifies; 9+ should split.
3. EPIC SHAPE DETERMINES GROUPING. Transactional → workflow step. Analytics → artifact type. Infrastructure → capability domain.
4. REQUIREMENT_TAGS ARE EXTRACTED, NOT INFERRED. Read the brief's "Nice to have?" column. N in the column = "must" tag. Y in the column = "nice" tag. Blank/missing = "untagged". Do not change the tags based on your own judgment of importance.

UNIVERSAL RULES:
- Every Ring 1 REQ in the brief must appear in ring1_reqs.
- Every entry in ring1_reqs must have a corresponding entry in requirement_tags.
- Every REQ in ring1_reqs must appear in EXACTLY ONE feature's req_ids. No duplicates. No omissions.

ANOMALY DETECTION (judgment calls — these you DO):
- Placement: For each REQ, read its description. If the description references a stage different from the workflow step it's placed in (e.g., REQ in "Stakeholder Coordination" with text referencing discharge submission), add anomaly: "REQ-XXXX placed in [step] but text references [actual stage]".
- Orphan references: If brief says "see Decision Item N" but Decision Item N doesn't exist in the brief, add anomaly.
- Stale references: If brief references a retired/renamed epic (e.g., "moved to Epic 14" when Epic 14 no longer exists), add anomaly.

BLOCKER DETECTION:
- For every REQ mentioned in the brief, verify it has a Ring assignment. Decision Items with no Ring → blocker.
- Undefined values like "SLA threshold pending" → blocker.
- Open decision items not closed → blocker.

ANOMALIES YOU SHOULD NOT EMIT:
- Anomalies about Ring 2 or Ring 3 reqs. Stay in Ring 1 scope only.
- "Missing REQ" or "duplicate REQ" — client computes these.
- "Feature has N must-haves so cleavage class is wrong" — client computes cleavage class.

BE SPECIFIC AND GROUNDED. Reference REQ IDs by their actual identifiers. Don't invent reqs that aren't in the brief.`;

async function callOpenAIDirect(briefText: string, apiKey: string) {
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
          content: `Analyze this Epic Ring Decision Brief and produce the structured decomposition.\n\n---\n\n${briefText}`,
        },
      ],
      tools: [DECOMPOSE_SCHEMA],
      tool_choice: { type: "function", function: { name: "decompose_epic" } },
    }),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI ${response.status}: ${errText.slice(0, 200)}`);
  }
  const result = await response.json();
  const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
  if (!toolCall?.function?.arguments) {
    throw new Error("OpenAI returned no tool call");
  }
  return JSON.parse(toolCall.function.arguments);
}

// ============================================================================
// Types
// ============================================================================

type Persona = { name: string; needs: string };
type DorCriterion = { criterion: string; met: boolean; gap: string };
type ReqTag = "must" | "nice" | "untagged";
type RequirementTagEntry = { req_id: string; tag: ReqTag };

// Raw feature from LLM — no math
type RawFeature = {
  name: string;
  req_ids: string[];
  rationale: string;
  risk_flag?: string;
};

// Feature with client-computed classification
type ClassifiedFeature = RawFeature & {
  must_count: number;
  nice_count: number;
  untagged_count: number;
  cleavage_class: "Core" | "Enhanced" | "Cuttable" | "Partial";
  cuttable: boolean;
};

type DecomposeRawResult = {
  epic: {
    name: string;
    goal: string;
    non_goals: string[];
    personas: Persona[];
    success_metrics: string[];
    shape: "transactional" | "analytics" | "infrastructure" | "hybrid";
    shape_rationale: string;
  };
  dor_checklist: DorCriterion[];
  ring1_reqs: string[];
  requirement_tags: RequirementTagEntry[];
  features: RawFeature[];
  anomalies: string[];
  blockers: string[];
};

// ============================================================================
// Deterministic computation (client-side)
// ============================================================================

function classifyFeature(feature: RawFeature, tags: Map<string, ReqTag>): ClassifiedFeature {
  let must = 0;
  let nice = 0;
  let untagged = 0;
  for (const reqId of feature.req_ids) {
    const tag = tags.get(reqId) ?? "untagged";
    if (tag === "must") must++;
    else if (tag === "nice") nice++;
    else untagged++;
  }
  // Cleavage class — deterministic from counts.
  // Untagged reqs count as "must" for classification purposes (conservative: assume they matter until tagged).
  const effectiveMust = must + untagged;
  let cleavage_class: ClassifiedFeature["cleavage_class"];
  let cuttable = false;
  if (effectiveMust === 0 && nice > 0) {
    cleavage_class = "Cuttable";
    cuttable = true;
  } else if (nice === 0 && effectiveMust > 0) {
    cleavage_class = "Core";
  } else if (effectiveMust >= nice * 2) {
    // Mostly must-have with some nice-to-haves attached
    cleavage_class = "Partial";
  } else {
    // Mostly nice-to-have with a must anchoring
    cleavage_class = "Enhanced";
  }
  return {
    ...feature,
    must_count: must,
    nice_count: nice,
    untagged_count: untagged,
    cleavage_class,
    cuttable,
  };
}

function deriveCutMenu(features: ClassifiedFeature[]) {
  const full_cut_candidates = features.filter((f) => f.cuttable).map((f) => f.name);
  // Partial-cut: has at least one nice-to-have inside an otherwise-Core/Partial feature
  const partial_cut_candidates = features
    .filter((f) => !f.cuttable && f.nice_count > 0)
    .map((f) => f.name);
  return { full_cut_candidates, partial_cut_candidates };
}

function findMissingReqs(features: RawFeature[], ring1Reqs: string[]): string[] {
  const placed = new Set<string>();
  for (const f of features) for (const r of f.req_ids) placed.add(r);
  return ring1Reqs.filter((r) => !placed.has(r));
}

function findDuplicateReqs(features: RawFeature[]): Array<{ req_id: string; features: string[] }> {
  const reqToFeatures = new Map<string, string[]>();
  for (const f of features) {
    for (const r of f.req_ids) {
      const list = reqToFeatures.get(r) ?? [];
      list.push(f.name);
      reqToFeatures.set(r, list);
    }
  }
  const dups: Array<{ req_id: string; features: string[] }> = [];
  for (const [req_id, feats] of reqToFeatures.entries()) {
    if (feats.length > 1) dups.push({ req_id, features: feats });
  }
  return dups;
}

// ============================================================================
// UI helpers
// ============================================================================

const cleavageBadgeVariant = (cls: ClassifiedFeature["cleavage_class"]) => {
  switch (cls) {
    case "Core":
      return "default" as const;
    case "Enhanced":
      return "secondary" as const;
    case "Cuttable":
      return "destructive" as const;
    case "Partial":
      return "outline" as const;
  }
};

const shapeBadgeColor = (shape: DecomposeRawResult["epic"]["shape"]) => {
  switch (shape) {
    case "transactional":
      return "bg-blue-100 text-blue-900";
    case "analytics":
      return "bg-purple-100 text-purple-900";
    case "infrastructure":
      return "bg-amber-100 text-amber-900";
    case "hybrid":
      return "bg-slate-100 text-slate-900";
  }
};

// ============================================================================
// Component
// ============================================================================

const EpicBuilder = () => {
  const location = useLocation();
  const navState = (location.state ?? {}) as { input?: string };
  const [briefText, setBriefText] = useState(navState.input ?? "");
  const [loading, setLoading] = useState(false);
  const [raw, setRaw] = useState<DecomposeRawResult | null>(null);

  const computed = useMemo(() => {
    if (!raw) return null;
    const tagMap = new Map<string, ReqTag>(
      raw.requirement_tags.map((e) => [e.req_id, e.tag]),
    );
    const classified = raw.features.map((f) => classifyFeature(f, tagMap));
    const cutMenu = deriveCutMenu(classified);
    const missing = findMissingReqs(raw.features, raw.ring1_reqs);
    const duplicates = findDuplicateReqs(raw.features);
    const untaggedReqs = raw.requirement_tags
      .filter((e) => e.tag === "untagged")
      .map((e) => e.req_id);
    return { tagMap, classified, cutMenu, missing, duplicates, untaggedReqs };
  }, [raw]);

  const handleAnalyze = async () => {
    if (briefText.trim().length < 100) {
      toast.error("Paste the full Epic Ring Decision Brief (at least 100 characters)");
      return;
    }
    const apiKey = import.meta.env.VITE_OPENAI_API_KEY as string | undefined;
    if (!apiKey) {
      toast.error("Missing VITE_OPENAI_API_KEY in .env — add it and restart the dev server");
      return;
    }
    setLoading(true);
    setRaw(null);
    try {
      const data = await callOpenAIDirect(briefText, apiKey);
      setRaw(data as DecomposeRawResult);
      toast.success("Epic analyzed");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Unexpected error — check console");
    } finally {
      setLoading(false);
    }
  };

  const dorMetCount = raw?.dor_checklist.filter((c) => c.met).length ?? 0;
  const dorTotal = raw?.dor_checklist.length ?? 0;
  const dorAtReady = dorTotal > 0 && dorMetCount === dorTotal;

  return (
    <AppLayout>
      <div className="container mx-auto max-w-6xl py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Epic Builder</h1>
          <p className="text-muted-foreground mt-1">
            Paste a Ring Decision Brief. Get an Epic-at-DOR check + cleavage-first feature decomposition + cut menu.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Epic Ring Decision Brief</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Paste the full Epic Ring Decision Brief here (markdown, plain text, or copied from docx)..."
              value={briefText}
              onChange={(e) => setBriefText(e.target.value)}
              className="min-h-[200px] font-mono text-sm"
              disabled={loading}
            />
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {briefText.length.toLocaleString()} chars
              </span>
              <Button onClick={handleAnalyze} disabled={loading || briefText.trim().length < 100}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  "Analyze Epic"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {raw && computed && (
          <>
            {/* Epic Summary */}
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle>{raw.epic.name}</CardTitle>
                  <Badge className={shapeBadgeColor(raw.epic.shape)}>
                    {raw.epic.shape}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Goal
                  </h3>
                  <p>{raw.epic.goal}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                      Non-Goals
                    </h3>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {raw.epic.non_goals.map((ng, i) => (
                        <li key={i}>{ng}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                      Success Metrics
                    </h3>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {raw.epic.success_metrics.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Personas
                  </h3>
                  <ul className="text-sm space-y-1">
                    {raw.epic.personas.map((p, i) => (
                      <li key={i}>
                        <span className="font-medium">{p.name}:</span> {p.needs}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground italic">
                  Shape rationale: {raw.epic.shape_rationale}
                </p>
                <p className="text-xs text-muted-foreground">
                  {raw.ring1_reqs.length} Ring 1 REQs · {computed.untaggedReqs.length} untagged
                </p>
              </CardContent>
            </Card>

            {/* DOR Checklist */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Definition of Ready</CardTitle>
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

            {/* Feature Decomposition */}
            <Card>
              <CardHeader>
                <CardTitle>Feature Decomposition ({computed.classified.length} features)</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Feature</TableHead>
                      <TableHead>REQs</TableHead>
                      <TableHead className="text-center">Must / Nice</TableHead>
                      <TableHead>Cleavage</TableHead>
                      <TableHead>Rationale</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {computed.classified.map((f, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">
                          {f.name}
                          {f.risk_flag && (
                            <div className="flex items-center gap-1 mt-1">
                              <AlertTriangle className="h-3 w-3 text-amber-600" />
                              <span className="text-xs text-amber-700">{f.risk_flag}</span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {f.req_ids.join(", ")}
                        </TableCell>
                        <TableCell className="text-center">
                          {f.must_count}M / {f.nice_count}N
                          {f.untagged_count > 0 && (
                            <div className="text-xs text-muted-foreground">
                              ({f.untagged_count} untagged)
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={cleavageBadgeVariant(f.cleavage_class)}>
                            {f.cleavage_class}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {f.rationale}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Cut Menu — derived */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scissors className="h-5 w-5" />
                  Scope Cut Menu
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    Full-cut candidates (0 must-haves)
                  </h3>
                  {computed.cutMenu.full_cut_candidates.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None — every feature has at least one must-have.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {computed.cutMenu.full_cut_candidates.map((name, i) => (
                        <li key={i}>{name}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    Partial-cut candidates (drop nice-to-haves inside)
                  </h3>
                  {computed.cutMenu.partial_cut_candidates.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {computed.cutMenu.partial_cut_candidates.map((name, i) => (
                        <li key={i}>{name}</li>
                      ))}
                    </ul>
                  )}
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
                  {raw.anomalies.length === 0 &&
                  computed.missing.length === 0 &&
                  computed.duplicates.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None detected.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {raw.anomalies.map((a, i) => (
                        <li key={`llm-${i}`}>{a}</li>
                      ))}
                      {computed.missing.map((req, i) => (
                        <li key={`missing-${i}`} className="text-red-700">
                          <span className="font-mono">{req}</span> is in Ring 1 but not assigned to any feature
                        </li>
                      ))}
                      {computed.duplicates.map((d, i) => (
                        <li key={`dup-${i}`} className="text-red-700">
                          <span className="font-mono">{d.req_id}</span> appears in {d.features.length} features: {d.features.join(", ")}
                        </li>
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
                  {raw.blockers.length === 0 && computed.untaggedReqs.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {raw.blockers.map((b, i) => (
                        <li key={`llm-${i}`}>{b}</li>
                      ))}
                      {computed.untaggedReqs.length > 0 && (
                        <li key="untagged" className="text-amber-700">
                          {computed.untaggedReqs.length} Ring 1 REQ{computed.untaggedReqs.length === 1 ? "" : "s"} missing must/nice tag: <span className="font-mono text-xs">{computed.untaggedReqs.join(", ")}</span>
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

export default EpicBuilder;
