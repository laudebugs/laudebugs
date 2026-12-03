export { type ConnectOptions, connect, type TypeClient, type WorkerClient } from './client.js';
export { collectLibs } from './libs.js';
export type { Port } from './protocol.js';
export { type ServeOptions, serve } from './serve.js';
export {
  type Completion,
  type CompletionName,
  type Completions,
  createTypeService,
  type Definition,
  type Details,
  type Diagnostic,
  type FullTypeService,
  type Hover,
  type Query,
  type SignatureHelp,
  type TypeService,
  type TypeServiceOptions,
} from './service.js';
