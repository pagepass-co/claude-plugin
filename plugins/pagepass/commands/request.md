---
description: Make a PagePass request page where people upload files to you
argument-hint: [what you're collecting, e.g. "tax documents from clients"]
---

Make a PagePass request page. My request: $ARGUMENTS

1. Work out what I'm collecting and any instructions or fields the page should show. If that isn't clear, ask me one short question first.
2. Call `pagepass_create_request_page`. Use access rules only if I asked for them.
3. Give me the link **exactly** as returned, including everything after `#`, and say in one line what visitors will see.

Later I can ask you to list or download submissions (`pagepass_list_submissions`, `pagepass_download_submission_files`).
