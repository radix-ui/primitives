export function isFunction(value: any): value is Function {
  return !(!value || '[object Function]' !== {}.toString.call(value));
}

export function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null && 'then' in value;
}
