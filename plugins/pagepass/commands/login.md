---
description: Connect Claude Code to your PagePass account
---

Connect PagePass: call the `pagepass_login` tool from the PagePass MCP server.

- If it says this computer is already signed in, tell me which account and stop.
- Otherwise show me the link and the four words **exactly** as the tool gives them, then tell me to open the link in a browser where I'm signed in to PagePass, type the four words, and choose Approve.
- Never open, fetch or approve the link yourself, and don't rephrase or reorder the four words.

When I say I've approved, call `pagepass_status` and tell me whether the sign-in finished.
