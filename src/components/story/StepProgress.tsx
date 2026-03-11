import { Check, FileInput, Sparkles, ClipboardCheck, Send } from "lucide-react";
import { cn } from "@/lib/utils";

type Step = 'input' | 'generating' | 'review' | 'push';

interface StepProgressProps {
  currentStep: Step;
  embedMode?: boolean;
}

const STEPS: { key: Step; label: string; icon: React.ElementType }[] = [
  { key: 'input', label: 'Input', icon: FileInput },
  { key: 'generating', label: 'Generate', icon: Sparkles },
  { key: 'review', label: 'Review', icon: ClipboardCheck },
  { key: 'push', label: 'Push', icon: Send },
];

const stepIndex = (step: Step) => STEPS.findIndex(s => s.key === step);

export function StepProgress({ currentStep, embedMode = false }: StepProgressProps) {
  const currentIdx = stepIndex(currentStep);

  return (
    <div className="flex items-center gap-3 mb-6">
      {/* Live Demo badge — embed mode only */}
      {embedMode && (
        <div className="flex items-center gap-1.5 rounded-full bg-red-500/10 border border-red-500/30 px-3 py-1 mr-1 shrink-0">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
          </span>
          <span className="text-xs font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
            Live Demo
          </span>
        </div>
      )}

      {/* Step indicators */}
      <div className="flex items-center gap-0 flex-1 min-w-0">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < currentIdx;
          const isCurrent = idx === currentIdx;
          const isFuture = idx > currentIdx;
          const Icon = step.icon;

          return (
            <div key={step.key} className="flex items-center flex-1 min-w-0 last:flex-none">
              {/* Step circle + label */}
              <div className="flex flex-col items-center gap-1 shrink-0">
                <div
                  className={cn(
                    "flex items-center justify-center w-8 h-8 rounded-full border-2 transition-colors",
                    isCompleted && "bg-primary border-primary text-primary-foreground",
                    isCurrent && "border-primary bg-primary/10 text-primary",
                    isFuture && "border-muted-foreground/30 text-muted-foreground/40"
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Icon className={cn("h-4 w-4", isCurrent && currentStep === 'generating' && "animate-spin")} />
                  )}
                </div>
                <span
                  className={cn(
                    "text-xs font-medium whitespace-nowrap",
                    isCompleted && "text-primary",
                    isCurrent && "text-primary",
                    isFuture && "text-muted-foreground/50"
                  )}
                >
                  {step.label}
                </span>
              </div>

              {/* Connecting line (skip after last step) */}
              {idx < STEPS.length - 1 && (
                <div className="flex-1 mx-2 mt-[-1rem]">
                  <div
                    className={cn(
                      "h-0.5 w-full rounded-full transition-colors",
                      idx < currentIdx ? "bg-primary" : "bg-muted-foreground/20"
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
