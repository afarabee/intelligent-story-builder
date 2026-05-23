import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Persona = {
  name: string;
  needs: string;
};

type DorCriterion = {
  criterion: string;
  met: boolean;
  gap: string;
};

type Feature = {
  name: string;
  req_ids: string[];
  must_count: number;
  nice_count: number;
  cleavage_class: "Core" | "Enhanced" | "Cuttable" | "Partial";
  cuttable: boolean;
  rationale: string;
  risk_flag?: string;
};

type DecomposeResult = {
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
  features: Feature[];
  cut_menu: {
    full_cut_candidates: string[];
    partial_cut_candidates: string[];
  };
  anomalies: string[];
  blockers: string[];
};

const DECOMPOSE_SCHEMA = {
  type: "function",
  function: {
    name: "decompose_epic",
    description:
      "Analyze an Epic Ring Decision Brief and produce: (1) structured Epic summary, (2) Definition of Ready checklist, (3) cleavage-first feature decomposition optimized for scope-cut conversations.",
    parameters: {
      type: "object",
      properties: {
        epic: {
          type: "object",
          properties: {
            name: { type: "string", description: "Epic name including number, e.g., 'Epic 3: Clinical Documentation'" },
            goal: { type: "string", description: "One-sentence goal statement" },
            non_goals: {
              type: "array",
              items: { type: "string" },
              description: "Explicit non-goals (things this epic does NOT cover)",
            },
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
              description: "Personas served by this epic and what each needs",
            },
            success_metrics: {
              type: "array",
              items: { type: "string" },
              description: "Measurable success criteria. If brief lacks metrics, propose them based on goals.",
            },
            shape: {
              type: "string",
              enum: ["transactional", "analytics", "infrastructure", "hybrid"],
              description:
                "Detected epic shape. Transactional = sequential user workflow. Analytics = dashboards/reports/alerts. Infrastructure = cross-cutting platform. Hybrid = mixed.",
            },
            shape_rationale: { type: "string", description: "Why this shape" },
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
              gap: { type: "string", description: "If not met, what's missing" },
            },
            required: ["criterion", "met", "gap"],
          },
          description:
            "Definition of Ready checklist. Use these 10 criteria: (1) Goal and non-goals explicit, (2) All personas with needs, (3) End-to-end workflow described, (4) Detailed user journey for primary persona, (5) Success metrics with measurement plan, (6) All Ring 1 reqs tagged must/nice, (7) Cross-epic dependencies resolved, (8) Internal references resolve, (9) Open decisions closed or carried forward, (10) Brenda signoff state.",
        },
        features: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "Feature name. Must pass the 'board sentence' test — smallest unit the COO would name in one sentence to her board." },
              req_ids: { type: "array", items: { type: "string" } },
              must_count: { type: "integer" },
              nice_count: { type: "integer" },
              cleavage_class: {
                type: "string",
                enum: ["Core", "Enhanced", "Cuttable", "Partial"],
                description: "Core = mostly/all must-have. Enhanced = mostly nice-to-have but tied to a Core sibling. Cuttable = all nice-to-have. Partial = mixed with cuttable nice-to-haves inside.",
              },
              cuttable: { type: "boolean", description: "True if the COO could drop this feature wholesale" },
              rationale: { type: "string", description: "Why this is its own feature; why this cleavage class" },
              risk_flag: { type: "string", description: "Optional. Political or clinical-fidelity sensitivity. Leave empty if none." },
            },
            required: ["name", "req_ids", "must_count", "nice_count", "cleavage_class", "cuttable", "rationale"],
          },
          description:
            "Feature decomposition. Apply CLEAVAGE-FIRST rule: group requirements so each feature is mostly must-have OR mostly nice-to-have, so the COO can cut whole features cleanly. Target 4-8 reqs per feature; 1-3 allowed if board-sentence test passes; 9+ flag for review. Use epic shape to choose primary grouping (workflow step for transactional, artifact type for analytics, capability domain for infrastructure).",
        },
        cut_menu: {
          type: "object",
          properties: {
            full_cut_candidates: { type: "array", items: { type: "string" }, description: "Feature names with 0 must-haves" },
            partial_cut_candidates: { type: "array", items: { type: "string" }, description: "Feature names with cuttable nice-to-haves inside" },
          },
          required: ["full_cut_candidates", "partial_cut_candidates"],
        },
        anomalies: {
          type: "array",
          items: { type: "string" },
          description:
            "Issues detected: misplaced reqs (req text doesn't match its workflow step), suspected semantic duplicates within or across epics, references to non-existent decision items, missing data. One item per anomaly.",
        },
        blockers: {
          type: "array",
          items: { type: "string" },
          description:
            "What must be resolved before this epic can ship: unringed reqs, untagged reqs, undefined SLA thresholds, open decision items. One item per blocker.",
        },
      },
      required: ["epic", "dor_checklist", "features", "cut_menu", "anomalies", "blockers"],
    },
  },
};

const SYSTEM_PROMPT = `You are a senior product manager assistant. Your job: analyze an Epic Ring Decision Brief and produce a cleavage-first feature decomposition that helps the COO cut scope cleanly under deadline pressure.

CORE PRINCIPLES:
1. CLEAVAGE-FIRST DECOMPOSITION. Group requirements so each feature is mostly must-have (Core) or mostly nice-to-have (Cuttable). The COO cuts at the feature level, not the requirement level. Avoid features that mix must-haves and nice-to-haves randomly — split them.
2. BOARD-SENTENCE RIGHT-SIZING. A feature is the smallest unit the COO would describe in one sentence to her board. Target 4-8 reqs/feature; 1-3 allowed when cleavage value justifies; 9+ should usually split.
3. EPIC SHAPE DETERMINES PRIMARY GROUPING. Transactional epics group by workflow step. Analytics epics group by artifact type (dashboard, alert, report, surface). Infrastructure epics group by capability domain.
4. PRE-CLEAVAGE STATE IS OK. If must/nice tags are missing, hypothesize cleavage from secondary signals like "Updated from Ring 2" markers — those reqs were nice-to-have until recently promoted, so they're likely cuttable.
5. SURFACE ANOMALIES AND BLOCKERS HONESTLY. Don't paper over missing data. If a req appears misplaced, say so. If a decision item is referenced but undefined, flag it.

Be specific and grounded. Reference REQ IDs by their actual identifiers. Don't invent reqs that aren't in the input.`;

async function callLovableAI(briefText: string, requestId: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) {
    return { success: false, error: "LOVABLE_API_KEY not configured" };
  }

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Analyze this Epic Ring Decision Brief and produce the structured decomposition.\n\n---\n\n${briefText}`,
    },
  ];

  const payload = {
    model: "google/gemini-2.5-pro",
    messages,
    tools: [DECOMPOSE_SCHEMA],
    tool_choice: { type: "function", function: { name: "decompose_epic" } },
  };

  try {
    console.log(`[sb-epic-decompose] requestId=${requestId} calling Lovable AI`);
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[sb-epic-decompose] requestId=${requestId} LLM error: ${response.status} ${errorText}`);
      if (response.status === 429) return { success: false, error: "Rate limit exceeded, please try again later" };
      if (response.status === 402) return { success: false, error: "Payment required, please add credits to workspace" };
      return { success: false, error: `LLM API error: ${response.status}` };
    }

    const result = await response.json();
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      try {
        const parsed = JSON.parse(toolCall.function.arguments);
        return { success: true, data: parsed };
      } catch (parseErr) {
        console.error(`[sb-epic-decompose] requestId=${requestId} failed to parse tool call:`, parseErr);
        return { success: false, error: "Failed to parse LLM response" };
      }
    }

    const content = result.choices?.[0]?.message?.content;
    if (content) {
      try {
        const parsed = JSON.parse(content);
        return { success: true, data: parsed };
      } catch {
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[1].trim());
            return { success: true, data: parsed };
          } catch {
            return { success: false, error: "Failed to parse JSON from LLM response" };
          }
        }
      }
    }
    return { success: false, error: "No valid response from LLM" };
  } catch (err) {
    console.error(`[sb-epic-decompose] requestId=${requestId} LLM call failed:`, err);
    return { success: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const requestId = crypto.randomUUID();

  try {
    const { brief_text } = await req.json();

    if (!brief_text || typeof brief_text !== "string" || brief_text.trim().length < 100) {
      return new Response(
        JSON.stringify({ error: "brief_text required, must be at least 100 characters" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const result = await callLovableAI(brief_text, requestId);

    if (!result.success) {
      return new Response(
        JSON.stringify({ error: result.error, request_id: requestId }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ ...result.data, request_id: requestId } as DecomposeResult & { request_id: string }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error(`[sb-epic-decompose] requestId=${requestId} handler error:`, err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error", request_id: requestId }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
