let epoch = 0;
export const currentSessionEpoch = () => epoch;
export function invalidateSession(): void {
  epoch += 1;
}
