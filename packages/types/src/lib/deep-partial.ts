/** `T` with every key optional, at every depth. Functions are kept as they are. */
export type DeepPartial<T> = T extends (...args: any[]) => any
  ? T
  : T extends Record<string, any>
    ? {
        [K in keyof T]?: DeepPartial<T[K]>;
      }
    : T;
