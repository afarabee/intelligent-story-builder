import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Layers, Boxes, FileText, ArrowRight, Upload, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { parseUploadedFile, SUPPORTED_EXTENSIONS } from "@/lib/parseUploadedFile";

// Hardcoded list of ETHOS epics for the parent-Epic picker.
// TODO: replace with dynamic list when Supabase persistence ships.
export const ETHOS_EPICS = [
  { id: "epic-0", name: "Epic 0: Platform Foundation" },
  { id: "epic-1", name: "Epic 1: Program Development" },
  { id: "epic-2", name: "Epic 2: Referral & Intake" },
  { id: "epic-3", name: "Epic 3: Clinical Documentation" },
  { id: "epic-4", name: "Epic 4: Supervision & Fidelity" },
  { id: "epic-5", name: "Epic 5: Outcomes, Reporting & Analytics" },
  { id: "epic-6", name: "Epic 6: Billing & Revenue Cycle" },
  { id: "epic-7", name: "Epic 7: Stakeholder & Funder Portals" },
  { id: "epic-8", name: "Epic 8: AI Foundation & Knowledge Base" },
  { id: "epic-9", name: "Epic 9: Multi-Model EBP" },
];

type WorkItemType = "epic" | "feature" | "story";

type ModeCard = {
  value: WorkItemType;
  icon: React.ReactNode;
  title: string;
  description: string;
  outputBlurb: string;
};

const MODE_CARDS: ModeCard[] = [
  {
    value: "epic",
    icon: <Layers className="h-6 w-6" />,
    title: "Epic",
    description: "Big-picture PRD covering an entire product area. Decomposes into multiple Features with a cut menu.",
    outputBlurb: "Epic at DOR + Feature decomposition + scope cut menu",
  },
  {
    value: "feature",
    icon: <Boxes className="h-6 w-6" />,
    title: "Feature",
    description: "Single feature spec with acceptance criteria. Optionally linked to a parent Epic.",
    outputBlurb: "Feature spec + AC + DOR check + handoff to Stories",
  },
  {
    value: "story",
    icon: <FileText className="h-6 w-6" />,
    title: "Story",
    description: "User story generation via the existing Story Builder. Best when you already have role/goal/benefit clarity.",
    outputBlurb: "User stories with DoR gate + 5-dim eval",
  },
];

type UploadedFile = {
  name: string;
  size: number;
  format: string;
  chars: number;
};

const Builder = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rawInput, setRawInput] = useState("");
  const [selectedType, setSelectedType] = useState<WorkItemType>("epic");
  const [parentEpic, setParentEpic] = useState<string>("none");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const successes: UploadedFile[] = [];
    const failures: string[] = [];
    let appendText = "";

    for (const file of Array.from(files)) {
      try {
        const parsed = await parseUploadedFile(file);
        successes.push({
          name: parsed.name,
          size: parsed.size,
          format: parsed.format,
          chars: parsed.text.length,
        });
        // Separate uploaded files with a header so the LLM can see file boundaries
        appendText += `\n\n--- ${parsed.name} ---\n\n${parsed.text}`;
      } catch (err) {
        failures.push(`${file.name}: ${err instanceof Error ? err.message : "parse failed"}`);
      }
    }

    if (appendText) {
      setRawInput((prev) => (prev.trim() ? prev + appendText : appendText.trimStart()));
    }
    if (successes.length > 0) {
      setUploadedFiles((prev) => [...prev, ...successes]);
      toast.success(`Imported ${successes.length} file${successes.length === 1 ? "" : "s"}`);
    }
    if (failures.length > 0) {
      toast.error(`Failed: ${failures.join("; ")}`);
    }

    // Clear the input so the same file can be re-selected if needed
    if (fileInputRef.current) fileInputRef.current.value = "";
    setUploading(false);
  };

  const removeUploadedFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
    toast.info("Note: file's content is still in the textarea — edit it manually if you want to remove it.");
  };

  const handleGenerate = () => {
    if (selectedType !== "story" && rawInput.trim().length < 100) {
      toast.error("Paste at least 100 characters of raw requirements data");
      return;
    }

    if (selectedType === "epic") {
      navigate("/epic-builder", { state: { input: rawInput } });
    } else if (selectedType === "feature") {
      navigate("/feature-builder", {
        state: {
          input: rawInput,
          parentEpicId: parentEpic === "none" ? null : parentEpic,
        },
      });
    } else {
      // Story mode — go to existing Story Generator. Pre-fill via state if input present.
      navigate("/", { state: rawInput.trim() ? { rawInput } : undefined });
    }
  };

  const minChars = selectedType === "story" ? 0 : 100;
  const canGenerate =
    selectedType === "story" || rawInput.trim().length >= minChars;

  return (
    <AppLayout>
      <div className="container mx-auto max-w-5xl py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Work Item Builder</h1>
          <p className="text-muted-foreground mt-1">
            Paste raw requirements data. Pick what to generate. The tool produces the right artifact at the right level of granularity.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>1. What do you want to generate?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {MODE_CARDS.map((card) => {
                const isSelected = selectedType === card.value;
                return (
                  <button
                    key={card.value}
                    type="button"
                    onClick={() => setSelectedType(card.value)}
                    className={`text-left p-4 rounded-lg border-2 transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className={`p-2 rounded-md ${
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        }`}
                      >
                        {card.icon}
                      </div>
                      <h3 className="font-semibold">{card.title}</h3>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">
                      {card.description}
                    </p>
                    <p className="text-xs text-muted-foreground italic">
                      → {card.outputBlurb}
                    </p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {selectedType === "feature" && (
          <Card>
            <CardHeader>
              <CardTitle>2. (Optional) Link to a parent Epic</CardTitle>
            </CardHeader>
            <CardContent>
              <Label htmlFor="parent-epic" className="text-sm text-muted-foreground mb-2 block">
                If this Feature belongs to a known Epic, pick it here. Leave as "None" for standalone.
              </Label>
              <Select value={parentEpic} onValueChange={setParentEpic}>
                <SelectTrigger id="parent-epic" className="w-full md:w-[400px]">
                  <SelectValue placeholder="Select parent Epic..." />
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
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>
              {selectedType === "feature" ? "3" : "2"}. Import Requirements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedType === "story" && (
              <p className="text-sm text-muted-foreground">
                Optional for Story mode — you can continue without input and use the Story Builder's structured form, or paste/upload context to carry forward.
              </p>
            )}

            {/* Upload section */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Upload documents</Label>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={SUPPORTED_EXTENSIONS}
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  id="file-upload"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Parsing...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Choose files
                    </>
                  )}
                </Button>
                <span className="text-xs text-muted-foreground">
                  Supported: .docx, .md, .txt (multiple files OK)
                </span>
              </div>

              {uploadedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {uploadedFiles.map((f, i) => (
                    <Badge key={i} variant="secondary" className="gap-1 pr-1">
                      <FileText className="h-3 w-3" />
                      <span className="font-mono text-xs">{f.name}</span>
                      <span className="text-muted-foreground">
                        ({f.chars.toLocaleString()} chars)
                      </span>
                      <button
                        type="button"
                        onClick={() => removeUploadedFile(i)}
                        className="ml-1 hover:bg-muted rounded"
                        aria-label={`Remove ${f.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* OR divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">and / or</span>
              </div>
            </div>

            {/* Paste section */}
            <div className="space-y-2">
              <Label htmlFor="raw-input" className="text-sm font-medium">
                Paste raw requirements
              </Label>
              <Textarea
                id="raw-input"
                placeholder={
                  selectedType === "epic"
                    ? "Paste the full Epic Ring Decision Brief (markdown, plain text, or copied from docx)..."
                    : selectedType === "feature"
                      ? "Paste the requirements that make up this feature — REQ IDs, descriptions, must/nice tags if known..."
                      : "(Optional) Paste raw context to carry forward as project context..."
                }
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                className="min-h-[160px] font-mono text-sm"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-sm text-muted-foreground">
                {rawInput.length.toLocaleString()} chars total
                {minChars > 0 && rawInput.length < minChars && (
                  <span className="ml-2 text-amber-600">
                    (need at least {minChars})
                  </span>
                )}
              </span>
              <Button onClick={handleGenerate} disabled={!canGenerate}>
                {selectedType === "story"
                  ? "Continue to Story Builder"
                  : `Generate ${selectedType === "epic" ? "Epic" : "Feature"}`}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default Builder;
