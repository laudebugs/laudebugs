export { type ConnectOptions, connect, type TypeClient, type WorkerClient } from './client.js';
export { collectLibs } from './libs.js';
export type { Port } from './protocol.js';
export { type ServeOptions, serve } from './serve.js';
export {
  type Completion,
  type Completions,
  createTypeService,
  type Diagnostic,
  type Hover,
  type TypeService,
  type TypeServiceOptions,
} from './service.js';
