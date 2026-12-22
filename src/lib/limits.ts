export const IMPORT_MAX_BYTES = 512 * 1024;
export const PROJECT_MAX_BYTES = 1024 * 1024;
export const IMPORT_MAX_PROJECTS = 50;
export const MAX_TERMINALS_PER_PROJECT = 400;

export class PayloadError extends Error {
  status: 400 | 413;
  constructor(message: string, status: 400 | 413) {
    super(message);
    this.status = status;
  }
}

export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new PayloadError("Förfrågan är för stor.", 413);
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    throw new PayloadError("Förfrågan är för stor.", 413);
  }
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new PayloadError("Ogiltig JSON.", 400);
  }
}

export function countTerminals(project: { tilluft?: { stammar?: { grenar?: { don?: unknown[] }[] }[] }; franluft?: { stammar?: { grenar?: { don?: unknown[] }[] }[] } }): number {
  const sides = [project.tilluft, project.franluft];
  let count = 0;
  for (const side of sides) {
    for (const stam of side?.stammar ?? []) {
      for (const gren of stam.grenar ?? []) {
        count += gren.don?.length ?? 0;
      }
    }
  }
  return count;
}
