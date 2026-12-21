/**
 * /del — Start a new session and delete the current session file
 *
 * Same as /new, but the old session JSONL is permanently unlinked (no trash,
 * no confirmation). Deletion happens only after the new session is live, so a
 * failed or cancelled switch leaves the old session intact.
 * Fails fast if Pi refuses a new session (e.g. while streaming).
 */

import { unlink } from "node:fs/promises";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
    pi.registerCommand("del", {
        description: "Start a new session and delete the current session file",
        handler: async (_args, ctx) => {
            // newSession does not reject mid-stream (it aborts the run), so check explicitly.
            if (!ctx.isIdle()) {
                ctx.ui.notify("Delete failed: Wait for the current response to finish before starting a new session.", "error");
                return;
            }

            // Capture path before replacement; sm/ctx are stale after it.
            const oldFile = ctx.sessionManager.getSessionFile();

            try {
                const result = await ctx.newSession({
                    withSession: async (fresh) => {
                        if (!oldFile) {
                            fresh.ui.notify("New session", "info");
                            return;
                        }
                        try {
                            await unlink(oldFile);
                        } catch (err) {
                            const msg = err instanceof Error ? err.message : String(err);
                            fresh.ui.notify(`New session, but failed to delete ${oldFile}: ${msg}`, "error");
                            return;
                        }
                        fresh.ui.notify(`New session. Deleted ${oldFile}`, "info");
                    },
                });
                if (result.cancelled) ctx.ui.notify("Delete cancelled", "info");
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                ctx.ui.notify(`Delete failed: ${msg}`, "error");
            }
        },
    });
}
