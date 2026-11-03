/**
 * Type-declaraties voor het Emscripten glue-bestand dds_web_wasm.js.
 */

export interface DdsWasmModule {
  _malloc: (size: number) => number;
  _free: (ptr: number) => void;
  getValue: (ptr: number, type: string) => number;
  ccall: (
    ident: string,
    returnType: string | null,
    argTypes: string[],
    args: unknown[]
  ) => number;
}

export interface CreateDdsModuleOptions {
  wasmBinary?: ArrayBuffer | Uint8Array;
  locateFile?: (path: string, scriptDirectory: string) => string;
}

export type CreateDdsModuleFn = (
  options?: CreateDdsModuleOptions
) => Promise<DdsWasmModule>;

declare const createDdsModule: CreateDdsModuleFn;

export { createDdsModule };
export default createDdsModule;
