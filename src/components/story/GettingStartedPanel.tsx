import { Lightbulb, X } from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface GettingStartedPanelProps {
  isOpen: boolean;
  onDismiss: () => void;
}

export function GettingStartedPanel({ isOpen, onDismiss }: GettingStartedPanelProps) {
  return (
    <div
      className={`transition-all duration-300 overflow-hidden ${
        isOpen ? "max-h-[500px] opacity-100 mb-6" : "max-h-0 opacity-0 mb-0"
      }`}
    >
      <div className="rounded-lg bg-blue-50 border border-blue-200 p-5 dark:bg-blue-950/30 dark:border-blue-800">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-lg font-semibold text-foreground">Getting Started</h3>
          </div>
          <button
            onClick={onDismiss}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/50"
            title="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-slate-600 dark:text-slate-300 mb-4">
          Welcome to the Story Generator! Follow the guided steps below to create, refine, and push high-quality user stories.
        </p>

        <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
          <li>
            <span className="font-medium text-foreground">Paste your requirements</span> — Enter raw specs, requirements, or context into Step 1, then generate your user story.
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
          💡 Tip: You can use the sidebar presets to quickly load example inputs and see the full workflow in action.
        </p>
      </div>
    </div>
  );
}
