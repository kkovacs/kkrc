// del.ts against a real Pi with the faux LLM (see rpc.ts).
// Run: bun test ~/.kkrc/pi-ext

import { describe, it, expect, afterEach } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startPi } from "./rpc";

const DEL = join(import.meta.dir, "..", "del.ts");

let pi: ReturnType<typeof startPi> | undefined;
let dir: string | undefined;
afterEach(() => {
    pi?.stop();
    pi = undefined;
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
});

describe("/del", () => {
    it("starts a new session and deletes the old session file", async () => {
        dir = mkdtempSync(join(tmpdir(), "pi-ext-del-"));
        pi = startPi([DEL], { args: ["--session-dir", dir] });
        await pi.turn("one");
        const [oldName] = readdirSync(dir);
        const oldFile = join(dir, oldName!);

        await pi.turn("/del");

        expect(pi.notifies).toEqual([{ message: `New session. Deleted ${oldFile}`, notifyType: "info" }]);
        expect(existsSync(oldFile)).toBe(false);

        await pi.turn("two");
        expect(await pi.lastText()).toBe("SEEN: two");
        pi.stop();
        const files = readdirSync(dir);
        expect(files.length).toBe(1);
        expect(files[0]).not.toBe(oldName);
    });

    it("just starts a new session when there is no session file", async () => {
        pi = startPi([DEL]); // --no-session
        await pi.turn("one");

        await pi.turn("/del");

        expect(pi.notifies).toEqual([{ message: "New session", notifyType: "info" }]);
        await pi.turn("two");
        expect(await pi.lastText()).toBe("SEEN: two");
    });

    it("fails fast while Pi is streaming and keeps the session file", async () => {
        dir = mkdtempSync(join(tmpdir(), "pi-ext-del-"));
        pi = startPi([DEL], { args: ["--session-dir", dir] });
        await pi.turn("one");
        const settled = pi.until((e) => e.type === "agent_settled");
        let isSettled = false;
        void settled.then(() => (isSettled = true));

        await pi.send({ type: "prompt", message: "SLOW" });
        const notified = pi.until((e) => e.type === "extension_ui_request" && e.method === "notify");
        await pi.send({ type: "prompt", message: "/del" });
        await notified;

        expect(isSettled).toBe(false); // failed fast, without waiting for SLOW
        expect(pi.notifies).toEqual([{
            message: "Delete failed: Wait for the current response to finish before starting a new session.",
            notifyType: "error",
        }]);
        await settled;
        expect(await pi.lastText()).toBe("SEEN: one | SLOW");
        expect(readdirSync(dir).length).toBe(1);
    });
});
