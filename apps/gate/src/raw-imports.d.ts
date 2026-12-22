// Vitest (Vite) reads a file as a string with `?raw`. Tests only.
declare module "*?raw" {
  const content: string
  export default content
}

// Vitest (Vite) lists the files a pattern matches with `import.meta.glob`. Tests only.
interface ImportMeta {
  glob(pattern: string): Record<string, () => Promise<unknown>>
}
