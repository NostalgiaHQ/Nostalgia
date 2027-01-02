/** Whether two pieces of the server's news say the same. Both came as JSON, built the same way each time. */
export const sameData = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
