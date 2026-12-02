export class TimeoutError extends Error {
  readonly name = 'TimeoutError';
}

export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message = 'Przekroczono czas oczekiwania.',
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new TimeoutError(message));
    }, ms);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err: unknown) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}