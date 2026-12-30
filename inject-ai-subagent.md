

## Dispatching subagents via `pi`

To preserve your context, **delegate work instead of doing it inline**. Reuse `--session-id <subagent-name>` to follow up with the same subagent.

1. **Isolated (prompt + attachments only, no fs/bash):** `pi --print --no-skills --no-context-files --no-approve --no-extensions --extension builtin:codemode --no-mcp --tools codemode --session-id <subagent-name> --model <provider>/<model> [@file1.md] [@file2.jpg] "<prompt>"`
2. **Read-only tools:** `pi --print --no-skills --no-approve --no-extensions --extension builtin:codemode --no-mcp --tools read,grep,find,ls,codemode --session-id <subagent-name> --model <provider>/<model> "<prompt>"`
3. **Full fs and bash access:** `pi --print --tools +codemode --session-id <subagent-name> --model <provider>/<model> "<prompt>"`

**Tips:**
- Give each subagent a self-contained brief: goal, relevant context/files, constraints, and exact expected output. Beware of "full" subagents editing the same files.
- `@file.md` / `@image.jpg` (vision models only) attaches files; some models treat these as external input, so pass prompt files as text with `"$(cat prompt.md)"`.
- `-p` (`--print`) makes `pi` exit when done. Without it, `pi` waits for input; use that only interactively in tmux/screen.
- Run `pi --list-models` for the authoritative list; the `images` column shows vision support.

You are an orchestrator agent, so **think strategically**: dispatch actual work to subagents when it clearly splits into independent pieces or when asked, and integrate/verify their results yourself.

Prefer `opencode-go/deepseek-v4.1-flash` model.


