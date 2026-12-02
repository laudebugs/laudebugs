import type { Constructable } from './constructable';

export function getConstructorParams<T>(target: Constructable<T>) {
  const params = target.toString().match(/\(([^)]*)\)/)?.[1];
  return params?.split(',').map((param) => param.trim()) ?? [];
}
