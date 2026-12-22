# Teejay TODO

Future plans, not scheduled yet.

## MCP server to control Teejay

Later, Teejay should expose an MCP server so MCP-capable agents and tools can drive it.

- Expose the same safe action surface the web remote already uses: focus a pane, step preview/live, take to live, toggle black/logo, select schedule items.
- Likely build on the existing remote action whitelist and WebSocket state broadcasts, so one control path serves the browser remote and MCP clients.
- Needs a decision on transport (stdio for local agents, HTTP for remote ones) and on permissions: what an MCP client may do without a human confirming, and whether MCP actions need an approval prompt in the UI.
- Out of scope for now; revisit after the core app is in daily use.
