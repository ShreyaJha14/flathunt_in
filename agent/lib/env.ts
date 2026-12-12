// Reads an environment variable without needing Node's type definitions.
type Env = { process?: { env?: Record<string, string | undefined> } };
export const env = (name: string): string | undefined => (globalThis as Env).process?.env?.[name]?.trim() || undefined;