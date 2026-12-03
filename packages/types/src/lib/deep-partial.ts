// Objects whose parts are not data to fill in one by one.
type Whole =
  // biome-ignore lint/complexity/noBannedTypes: a value typed Function must be kept whole too
  | Function
  | Date
  | RegExp
  | Map<any, any>
  | Set<any>
  | ReadonlyMap<any, any>
  | ReadonlySet<any>
  | Error
  | WeakMap<any, any>
  | WeakSet<any>
  | Promise<any>
  | ArrayBuffer
  | ArrayBufferView;
// Primitives, branded ones such as `string & { brand: 'id' }` included.
type Primitive = string | number | boolean | bigint | symbol | null | undefined;

/** `T` with every key optional, at every depth. Primitives, functions and built-in objects are kept as they are. */
export type DeepPartial<T> = T extends Whole | Primitive
  ? T
  : T extends object
    ? {
        [K in keyof T]?: DeepPartial<T[K]>;
      }
    : T;
