import { IS_DEVELOPMENT } from '@radix-ui/env-check/is-development';

export function warning(condition: unknown, message: string): void {
  if (IS_DEVELOPMENT) {
    if (condition) {
      return;
    }

    try {
      console.warn(message);
      throw new Error(message);
    } catch {}
  }
}
