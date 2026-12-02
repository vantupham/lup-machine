import type { PortLike } from '@/core/ml/worker-protocol';

type Listener = (event: { data: unknown }) => void;

/** Cặp cổng giả: gửi bất đồng bộ, sao chép bằng structuredClone (có chuyển giao) như postMessage thật. */
export class FakePort implements PortLike {
  peer: FakePort | null = null;
  readonly sent: unknown[] = [];
  private readonly listeners = new Map<string, Listener[]>();
  postMessage(message: unknown, transfer: Transferable[] = []): void {
    this.sent.push(message);
    const copy = structuredClone(message, { transfer });
    queueMicrotask(() => this.peer?.emit('message', { data: copy }));
  }
  addEventListener(type: 'message' | 'error', listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  emit(type: string, event: { data: unknown }): void {
    this.listeners.get(type)?.forEach((l) => l(event));
  }
}

/** Hai cổng nối với nhau: [phía giao diện, phía worker]. */
export function portPair(): [FakePort, FakePort] {
  const a = new FakePort();
  const b = new FakePort();
  a.peer = b;
  b.peer = a;
  return [a, b];
}
