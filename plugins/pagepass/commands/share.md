---
description: Share a file through PagePass with access rules (password, email gate, expiry...)
argument-hint: <file path> [how to protect it, e.g. "password, expires Friday"]
---

Share a file with PagePass. My request: $ARGUMENTS

1. Work out which file I mean. If no path was given, or it is ambiguous, ask me before uploading anything.
2. Work out the access rules from what I said. If I didn't say how to protect it, ask me in one short question (for example: password, email gate, expiry date, view limit, or open to anyone with the link) rather than picking for me.
3. Call `pagepass_share_file` with the path and the rules. For a password link, let PagePass generate the password: never make one up and never ask me for one.
4. Give me the link **exactly** as returned, including everything after `#` (that part is the decryption key, and the link won't open without it), plus the password if there is one, and a one-line summary of the rules.

If PagePass says this computer isn't signed in, tell me to run `/pagepass:login`.
