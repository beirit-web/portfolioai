export function gate() {
  let release: () => void = () => {};
  const ready = new Promise<void>(resolve => { release = resolve; });
  return { ready, release };
}
