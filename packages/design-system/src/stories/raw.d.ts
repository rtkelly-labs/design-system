// Vite's `?raw` import, typed locally: `vite/client` is not in this package's tsconfig.
declare module '*?raw' {
  const text: string;
  export default text;
}
