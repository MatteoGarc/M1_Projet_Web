import { Readable } from "node:stream";
import { spec } from "node:test/reporters";

/** Keep the standard spec report readable; retain recent application logs on failure. */
export default async function* reporter(source) {
  async function* events() {
    const logs = [];
    for await (const event of source) {
      if (["test:stdout", "test:stderr"].includes(event.type) && process.env.GPC_TEST_LOGS !== "1") {
        logs.push(event);
        if (logs.length > 40) logs.shift();
        continue;
      }
      if (event.type === "test:fail") {
        yield* logs;
        logs.length = 0;
      }
      yield event;
    }
  }
  yield* Readable.from(events()).pipe(new spec());
}
