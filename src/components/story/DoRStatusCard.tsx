import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, AlertCircle, Sparkles, RefreshCw } from "lucide-react";

const FIXING_MESSAGES = [
  "Rewriting acceptance criteria…",
  "Checking testability…",
  "Improving clarity…",
  "Validating structure…",
  "Almost done…",
];

interface DoRResult {
  passed: boolean;
  iterations: number;
  fail_reasons: string[];
}

interface DoRStatusCardProps {
  dor: DoRResult;
  onFixWithAI?: () => void;
  isFixing?: boolean;
}

export function DoRStatusCard({ dor, onFixWithAI, isFixing }: DoRStatusCardProps) {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (!isFixing) { setMsgIndex(0); return; }
    const id = setInterval(() => setMsgIndex(p => (p + 1) % FIXING_MESSAGES.length), 2500);
    return () => clearInterval(id);
  }, [isFixing]);

  return (
    <Card className={dor.passed ? "bg-green-50/50 border-green-200 dark:bg-green-950/20 dark:border-green-900" : "bg-red-50/50 border-red-200 dark:bg-red-950/20 dark:border-red-900"}>
      <CardHeader className="pb-2 pt-3">
        <CardTitle className="text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            {dor.passed ? (
              <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
            ) : (
              <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
            )}
            <span>Definition of Ready (DoR)</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={dor.passed ? "outline" : "destructive"} className="text-xs">
              {dor.passed ? "Passed" : "Failed"}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {dor.iterations} iteration{dor.iterations !== 1 ? 's' : ''}
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <p className="text-xs text-muted-foreground px-4 pb-2">
        A checklist that confirms the story has enough detail to begin development.
      </p>

      {!dor.passed && dor.fail_reasons.length > 0 && (
        <CardContent className="pt-0 pb-3">
          <div className="mt-2 p-2 bg-red-50 dark:bg-red-950/30 rounded border border-red-100 dark:border-red-900">
            <p className="text-xs font-medium text-red-800 dark:text-red-300 mb-1 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              Why it failed:
            </p>
            <ul className="space-y-0.5 pl-4">
              {dor.fail_reasons.map((reason, idx) => (
                <li key={idx} className="text-xs text-red-700 dark:text-red-400 list-disc">
                  {reason}
                </li>
              ))}
            </ul>
          </div>

          {isFixing && (
            <div className="mt-3 rounded-lg bg-primary/10 border border-primary/20 p-3 animate-fade-in">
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

          {onFixWithAI && (
            <Button
              size="sm"
              variant="outline"
              className="mt-3 w-full gap-2"
              onClick={onFixWithAI}
              disabled={isFixing}
            >
              {isFixing ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isFixing ? "Fixing…" : "Fix with AI"}
            </Button>
          )}
        </CardContent>
      )}
    </Card>
  );
}
