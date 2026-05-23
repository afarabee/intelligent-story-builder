import { useState } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Persona = { name: string; needs: string };
type DorCriterion = { criterion: string; met: boolean; gap: string };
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
  request_id: string;
};

const cleavageBadgeVariant = (cls: Feature["cleavage_class"]) => {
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

const shapeBadgeColor = (shape: DecomposeResult["epic"]["shape"]) => {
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

const EpicBuilder = () => {
  const [briefText, setBriefText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DecomposeResult | null>(null);

  const handleAnalyze = async () => {
    if (briefText.trim().length < 100) {
      toast.error("Paste the full Epic Ring Decision Brief (at least 100 characters)");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("sb-epic-decompose", {
        body: { brief_text: briefText },
      });
      if (error) {
        console.error(error);
        toast.error(`Analysis failed: ${error.message}`);
        return;
      }
      if (data?.error) {
        toast.error(`Analysis failed: ${data.error}`);
        return;
      }
      setResult(data as DecomposeResult);
      toast.success("Epic analyzed");
    } catch (err) {
      console.error(err);
      toast.error("Unexpected error — check console");
    } finally {
      setLoading(false);
    }
  };

  const dorMetCount = result?.dor_checklist.filter((c) => c.met).length ?? 0;
  const dorTotal = result?.dor_checklist.length ?? 0;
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

        {result && (
          <>
            {/* Epic Summary */}
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle>{result.epic.name}</CardTitle>
                  <Badge className={shapeBadgeColor(result.epic.shape)}>
                    {result.epic.shape}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                    Goal
                  </h3>
                  <p>{result.epic.goal}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                      Non-Goals
                    </h3>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {result.epic.non_goals.map((ng, i) => (
                        <li key={i}>{ng}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                      Success Metrics
                    </h3>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {result.epic.success_metrics.map((m, i) => (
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
                    {result.epic.personas.map((p, i) => (
                      <li key={i}>
                        <span className="font-medium">{p.name}:</span> {p.needs}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground italic">
                  Shape rationale: {result.epic.shape_rationale}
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
                  {result.dor_checklist.map((c, i) => (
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
                <CardTitle>Feature Decomposition</CardTitle>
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
                    {result.features.map((f, i) => (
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

            {/* Cut Menu */}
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
                    Full-cut candidates
                  </h3>
                  {result.cut_menu.full_cut_candidates.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None — every feature has at least one must-have.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {result.cut_menu.full_cut_candidates.map((name, i) => (
                        <li key={i}>{name}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    Partial-cut candidates (drop nice-to-haves inside)
                  </h3>
                  {result.cut_menu.partial_cut_candidates.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {result.cut_menu.partial_cut_candidates.map((name, i) => (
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
                  {result.anomalies.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None detected.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {result.anomalies.map((a, i) => (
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
                  {result.blockers.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">None.</p>
                  ) : (
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {result.blockers.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>

            <p className="text-xs text-muted-foreground text-right">
              Request ID: {result.request_id}
            </p>
          </>
        )}
      </div>
    </AppLayout>
  );
};

export default EpicBuilder;
