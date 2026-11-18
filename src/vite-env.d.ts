/// <reference types="vite/client" />

declare module '*.pbn?raw' {
  const content: string;
  export default content;
}
