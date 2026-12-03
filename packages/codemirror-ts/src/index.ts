export { type ConnectOptions, connect, type TypeClient, type WorkerClient } from './client.js';
export { collectLibs } from './libs.js';
export type { Port } from './protocol.js';
export { type ServeOptions, serve } from './serve.js';
export {
  type Completion,
  type CompletionName,
  type CompletionOptions,
  type Completions,
  createTypeProject,
  createTypeService,
  type Definition,
  type Details,
  type Diagnostic,
  type FullTypeProject,
  type FullTypeService,
  type Hover,
  type Query,
  type SignatureHelp,
  type TextEdit,
  type TypeProject,
  type TypeService,
  type TypeServiceOptions,
} from './service.js';
