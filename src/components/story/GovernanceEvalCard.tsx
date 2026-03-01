import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  Sparkles,
} from "lucide-react";
import type { EvalResult } from "./RunEvaluationCard";
import { EvalScoringHelpModal } from "./EvalScoringHelpModal";

const FIXING_MESSAGES = [
  "Rewriting acceptance criteria…",
  "Checking testability…",
  "Improving clarity…",
  "Validating structure…",
  "Almost done…",
];

interface GovernanceEvalCardProps {
  evalResult: EvalResult;
  dor: { passed: boolean; iterations: number; fail_reasons: string[] };
  acceptanceCriteria: string[];
  onImproveWeakCriteria?: () => void;
  isFixing?: boolean;
  onMenuAction?: (action: string) => void;
}

function getDimensionBadge(score: number) {
  if (score >= 4.5) return { label: "Excellent", className: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 border-green-200 dark:border-green-800" };
  if (score >= 3.5) return { label: "Good", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800" };
  if (score >= 2.5) return { label: "Review", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800" };
  return { label: "Needs Work", className: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300 border-red-200 dark:border-red-800" };
}

function getStatusSummary(evalResult: EvalResult): string {
  const flagCount = evalResult.flags.length;
  if (flagCount === 0) return "All criteria meet quality standards.";
  const unclearCount = evalResult.unclear_ac_indices?.length ?? 0;
  if (unclearCount > 0) return `${unclearCount} criteri${unclearCount === 1 ? "on needs" : "a need"} measurable outcomes.`;
  return `${flagCount} issue${flagCount === 1 ? "" : "s"} flagged for review.`;
}

export function GovernanceEvalCard({
  evalResult,
  dor,
  acceptanceCriteria,
  onImproveWeakCriteria,
  isFixing,
  onMenuAction,
}: GovernanceEvalCardProps) {
  const [expandedDims, setExpandedDims] = useState<string[]>([]);
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (!isFixing) { setMsgIndex(0); return; }
    const id = setInterval(() => setMsgIndex(p => (p + 1) % FIXING_MESSAGES.length), 2500);
    return () => clearInterval(id);
  }, [isFixing]);

  const toggleDim = (dim: string) =>
    setExpandedDims((prev) =>
      prev.includes(dim) ? prev.filter((d) => d !== dim) : [...prev, dim]
    );

  const progressValue = (evalResult.overall / 5) * 100;
  const passed = !evalResult.needs_review;

  return (
    <Card className="h-fit">
      <CardHeader className="pb-3 pt-4 px-4">
        <CardTitle className="text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>Governance Evaluation</span>
            <EvalScoringHelpModal />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onMenuAction?.("export")}>
                Export Report
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMenuAction?.("raw_scores")}>
                View Raw Scores
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMenuAction?.("reset")}>
                Reset Evaluation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardTitle>
      </CardHeader>

      <CardContent className="px-4 pb-4 pt-0 space-y-4">
        {/* Overall Readiness */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Overall Readiness</span>
            <span className="font-semibold">{evalResult.overall} / 5</span>
          </div>
          <Progress
            value={progressValue}
            className="h-2.5"
            style={
              {
                "--progress-color": passed
                  ? "hsl(142 71% 45%)"
                  : "hsl(38 92% 50%)",
              } as React.CSSProperties
            }
          />
        </div>

        {/* Status Line */}
        <div className="flex items-start gap-2 text-sm">
          {passed ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
              <span className="text-green-700 dark:text-green-300 font-medium">Passed</span>
            </>
          ) : (
            <>
              <AlertCircle className="h-4 w-4 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="text-red-600 dark:text-red-400 font-medium">Not Ready</span>
                <span className="text-muted-foreground ml-1.5">— {getStatusSummary(evalResult)}</span>
              </div>
            </>
          )}
        </div>

        {/* Dimension Rows */}
        <div className="space-y-1">
          {Object.entries(evalResult.dimensions).map(([dimension, score]) => {
            const badge = getDimensionBadge(score);
            const isExpanded = expandedDims.includes(dimension);
            const explanations = evalResult.explanations?.[dimension];
            const hasDetails = explanations && explanations.length > 0;

            return (
              <Collapsible
                key={dimension}
                open={isExpanded}
                onOpenChange={() => hasDetails && toggleDim(dimension)}
              >
                <CollapsibleTrigger
                  className="w-full"
                  disabled={!hasDetails}
                >
                  <div
                    className={`flex items-center justify-between px-2.5 py-2 rounded-md text-sm transition-colors ${
                      hasDetails
                        ? "hover:bg-muted/60 cursor-pointer"
                        : "cursor-default"
                    }`}
                  >
                    <span className="capitalize text-foreground">
                      {dimension.replace(/_/g, " ")}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-xs border ${badge.className}`}
                      >
                        {badge.label}
                      </Badge>
                      {hasDetails &&
                        (isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        ))}
                    </div>
                  </div>
                </CollapsibleTrigger>
                {hasDetails && (
                  <CollapsibleContent>
                    <ul className="ml-3 mt-1 mb-2 space-y-0.5 pl-4 border-l-2 border-muted">
                      {explanations.map((reason, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-muted-foreground list-disc"
                        >
                          {reason}
                        </li>
                      ))}
                    </ul>
                  </CollapsibleContent>
                )}
              </Collapsible>
            );
          })}
        </div>

        {/* AC-Level Issue Callouts */}
        {evalResult.unclear_ac_indices &&
          evalResult.unclear_ac_indices.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Criteria Issues
              </span>
              {evalResult.unclear_ac_indices.map((acIdx) => {
                const acText = acceptanceCriteria[acIdx] ?? "";
                // Try to find a specific explanation from flags
                const explanation =
                  Object.values(evalResult.explanations ?? {})
                    .flat()
                    .find((e) =>
                      e.toLowerCase().includes(`ac #${acIdx + 1}`) ||
                      e.toLowerCase().includes(`criterion ${acIdx + 1}`)
                    ) ??
                  (acText
                    ? `AC #${acIdx + 1}. Subjective or unmeasurable phrasing detected.`
                    : `AC #${acIdx + 1}. Needs clearer, testable language.`);

                return (
                  <div
                    key={acIdx}
                    className="flex items-start gap-2 text-xs p-2 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-red-500 flex-shrink-0 mt-0.5" />
                    <span className="text-red-700 dark:text-red-300">
                      {explanation}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

        {/* In-progress animation */}
        {isFixing && (
          <div className="rounded-lg bg-primary/10 border border-primary/20 p-3 animate-fade-in">
            <div className="flex items-center gap-2">
              <div className="relative flex-shrink-0">
                <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
                <Sparkles className="relative h-4 w-4 text-primary animate-pulse" />
              </div>
              <p key={msgIndex} className="text-xs font-medium text-primary animate-fade-in">
                {FIXING_MESSAGES[msgIndex]}
              </p>
            </div>
            <div className="flex gap-1 mt-2 ml-6">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-primary/60"
                  style={{ animation: `pulse 1.4s ease-in-out ${i * 0.2}s infinite` }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Improve Button */}
        {onImproveWeakCriteria && evalResult.needs_review && (
          <Button
            onClick={onImproveWeakCriteria}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            disabled={isFixing}
          >
            {isFixing ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            {isFixing ? "Fixing…" : "Improve Weak Criteria"}
          </Button>
        )}

        {/* Iteration Metadata */}
        <p className="text-xs text-muted-foreground text-center">
          (Iteration: {dor.iterations} — Last score: {evalResult.overall})
        </p>
      </CardContent>
    </Card>
  );
}
