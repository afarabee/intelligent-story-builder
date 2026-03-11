import { useState } from "react";
import { Lightbulb, ChevronDown, ChevronRight } from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface WorkflowGuideProps {
  defaultOpen?: boolean;
}

export function WorkflowGuide({ defaultOpen = true }: WorkflowGuideProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg bg-blue-50 border border-blue-200 dark:bg-blue-950/30 dark:border-blue-800 mb-6">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 w-full p-4 text-left hover:bg-blue-100/50 dark:hover:bg-blue-900/30 transition-colors rounded-lg"
      >
        {isOpen ? (
          <ChevronDown className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
        )}
        <Lightbulb className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
        <h3 className="text-base font-semibold text-foreground">Workflow Guide</h3>
      </button>

      <div
        className={`transition-all duration-300 overflow-hidden ${
          isOpen ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="px-5 pb-5">
          <p className="text-slate-600 dark:text-slate-300 mb-4">
            Follow these steps to create, refine, and push high-quality user stories.
          </p>

          <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
            <li>
              <span className="font-medium text-foreground">Paste your requirements</span> — Enter raw specs, requirements, or context, then generate your user story.
            </li>
            <li>
              <span className="font-medium text-foreground">Review &amp; refine</span> — Use the built-in evaluations and Chat panel to iterate on acceptance criteria and story quality.
            </li>
            <li>
              <span className="font-medium text-foreground">Push to ADO</span> — Once satisfied, generate dev notes and push the finalized story to Azure DevOps.
            </li>
          </ol>

          <Separator className="my-4 bg-blue-200 dark:bg-blue-800" />

          <p className="text-xs text-muted-foreground">
            Tip: Use the sidebar presets to quickly load example inputs and see the full workflow in action.
          </p>
        </div>
      </div>
    </div>
  );
}

// Keep backward-compatible export name
export { WorkflowGuide as GettingStartedPanel };
