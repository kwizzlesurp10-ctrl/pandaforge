import { EventEmitter } from "node:events";
import type { EventMsg } from "@pandaforge/core/protocol";

export interface BusEvent {
  seq: number;
  ts: number;
  topic: EventMsg["topic"];
  data: unknown;
}

/** In-process pub/sub + a ring buffer for HTTP polling (dashboard). Frames are not buffered. */
class Bus extends EventEmitter {
  private seq = 0;
  readonly recent: BusEvent[] = [];
  publish(topic: EventMsg["topic"], data: unknown) {
    const ev: BusEvent = { seq: ++this.seq, ts: Date.now(), topic, data };
    if (topic !== "frame" && topic !== "record-chunk") {
      this.recent.push(ev);
      if (this.recent.length > 500) this.recent.shift();
    }
    this.emit("event", ev);
  }
  since(seq: number) {
    return this.recent.filter((e) => e.seq > seq);
  }
}
export const bus = new Bus();
bus.setMaxListeners(100);
