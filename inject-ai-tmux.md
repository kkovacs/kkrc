

## Long-running processes (dev servers, etc.) in tmux windows

Shared session `llm`, unless told otherwise. Always target `llm:NAME` (distinct NAMEs; never bare `:NAME`). Use these commands:

```bash
tmux has-session -t llm 2>/dev/null || tmux new-session -d -s llm # Bootstrap tmux session
tmux list-windows -t llm -F '#I: #W' # list windows
tmux new-window -t llm -S -n NAME # Idempotent: create or select window
tmux send-keys -t llm:NAME -R \; clear-history -t llm:NAME \; send-keys -t llm:NAME 'command here' Enter # Start the process, clears so capture-pane shows only this run
tmux capture-pane -t llm:NAME -p # Verify running; check for errors; use "-S -" for full scrollback, "-S -20" for last 20 lines
tmux send-keys -t llm:NAME C-c # To stop running process. Always send ctrl+c in separate send-keys!
tmux kill-window -t llm:NAME # Force kill, last resort; kills session if last window killed
tmux send-keys -t llm:NAME 'make; tmux wait-for -S build1' Enter # run command, signal when done
tmux wait-for build1 # block until the command signals
```

Gotchas:
- Always use `-S` with `-n NAME`: this idempotently creates the window if it doesn't exist or selects the existing one. (Without `-S`, new-window creates duplicate windows with the same name, making `llm:NAME` targets unreliable.)
- Start processes with send-keys after creating an empty window, not as the window command — otherwise C-c kills the window, not just the process.
- Kill/stop **only sessions/windows you created**. Others might be working in the same tmux. **You** might be running in tmux, don't kill your own process.


