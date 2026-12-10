export type SerialQueue = <T>(work: () => Promise<T>) => Promise<T>;

/** One failed write leaves the queue usable for the next operation. */
export function createSerialQueue(): SerialQueue {
  let tail = Promise.resolve();
  return (work) => {
    const result = tail.then(work);
    tail = result.then(() => undefined, () => undefined);
    return result;
  };
}
