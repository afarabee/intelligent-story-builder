import { Lightbulb, X } from "lucide-react";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";

interface GettingStartedPanelProps {
  isOpen?: boolean;
  onDismiss?: () => void;
}

export function GettingStartedPanel({ isOpen = false, onDismiss }: GettingStartedPanelProps) {
  return (
    <Collapsible open={isOpen}>
      <CollapsibleContent className="overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-5">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-lg">Getting Started</h3>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onDismiss}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Body */}
          <div className="text-slate-600 space-y-3 leading-relaxed">
            <p className="font-bold">
              Welcome to the Intelligent Story Builder! Here's how to create your first user story:
            </p>

            <ol className="space-y-2 list-decimal list-inside">
              <li>
                <span className="font-bold">Describe your feature</span> — Paste your raw requirements, feature description, or business need into the "Specifications & Requirements" field below. You can also upload reference documents like PRDs, design specs, or screenshots.
              </li>
              <li>
                <span className="font-bold">Customize (optional)</span> — Use the "Custom Prompt" field to add specific instructions, such as preferred tone, format, or focus areas (e.g., "Include edge cases" or "Focus on API integration").
              </li>
              <li>
                <span className="font-bold">Generate</span> — Click the "Generate User Story" button. The AI will analyze your input and produce a structured, production-ready user story with acceptance criteria.
              </li>
            </ol>

            <hr className="border-border my-3" />

            <p className="text-sm text-muted-foreground">
              💡 Tip: Use the Preset Scenarios in the sidebar to see a fully worked example.
            </p>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
