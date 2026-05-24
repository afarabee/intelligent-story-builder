// Lightweight client-side file parser for the Work Item Builder.
// Supports: .txt, .md, .markdown (native FileReader), .docx (mammoth via esm.sh CDN).
//
// CDN dependency note: mammoth is loaded at runtime from esm.sh because the
// project's npm registry is currently blocked by an SSL cert issue in this
// environment. When npm install becomes available, swap to a local install:
//   1. `npm install mammoth`
//   2. Replace the dynamic import below with: `import mammoth from "mammoth"`

const MAMMOTH_CDN = "https://esm.sh/mammoth@1.9.1";

let mammothPromise: Promise<typeof import("mammoth")> | null = null;
function loadMammoth(): Promise<typeof import("mammoth")> {
  if (!mammothPromise) {
    mammothPromise = import(/* @vite-ignore */ MAMMOTH_CDN);
  }
  return mammothPromise;
}

export type ParsedFile = {
  name: string;
  size: number;
  text: string;
  format: "txt" | "md" | "docx";
};

export type ParseError = {
  name: string;
  reason: string;
};

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot === -1 ? "" : filename.slice(dot + 1).toLowerCase();
}

async function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file);
  });
}

async function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(new Error("Unexpected reader result"));
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsArrayBuffer(file);
  });
}

export async function parseUploadedFile(file: File): Promise<ParsedFile> {
  const ext = getExtension(file.name);

  if (ext === "txt") {
    return { name: file.name, size: file.size, text: await readAsText(file), format: "txt" };
  }
  if (ext === "md" || ext === "markdown") {
    return { name: file.name, size: file.size, text: await readAsText(file), format: "md" };
  }
  if (ext === "docx") {
    const mammoth = await loadMammoth();
    const arrayBuffer = await readAsArrayBuffer(file);
    // mammoth.extractRawText returns { value: string, messages: [...] }
    // esm.sh wraps the CJS module — handle both default and direct export shapes
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const m: any = (mammoth as any).default ?? mammoth;
    const result = await m.extractRawText({ arrayBuffer });
    return {
      name: file.name,
      size: file.size,
      text: result.value ?? "",
      format: "docx",
    };
  }

  throw new Error(
    `Unsupported file type: .${ext}. Supported: .txt, .md, .docx`,
  );
}

export const SUPPORTED_EXTENSIONS = ".txt,.md,.markdown,.docx";
