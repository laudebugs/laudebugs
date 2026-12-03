/// <reference lib="dom" />
// Checked by `pnpm typecheck` only: the browser's own objects must fit `Port` as they are.
import type { Port } from '../src/protocol.js';

declare const worker: Worker;
declare const port: MessagePort;
export const ports: Port[] = [worker, port];
