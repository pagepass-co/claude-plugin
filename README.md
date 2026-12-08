# PagePass for Claude Code

Use [PagePass](https://pagepass.co) from Claude Code. Ask Claude to share a file behind a password or an email gate, make a link that expires on Friday, set up a page where clients upload documents, or download what they sent.

Files are encrypted on your computer before they leave it, the same way the PagePass web app does it. PagePass never sees your files, their names, or your keys.

This plugin installs the [PagePass MCP server](https://www.npmjs.com/package/@_pagepass/mcp) (`@_pagepass/mcp` on npm), plus slash commands and a skill that teaches Claude how to use it safely. Every tool comes from that server: the plugin only sets it up and keeps it updated. You need a PagePass account and Node.js 20 or later.

## Install

At the Claude Code prompt:

```
/plugin marketplace add pagepass-co/claude-plugin
/plugin install pagepass@pagepass
```

From a shell:

```sh
claude plugin marketplace add pagepass-co/claude-plugin
claude plugin install pagepass@pagepass
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `pagepass-co/claude-plugin`, then add **pagepass**.

Then sign in with `/pagepass:login`.

**Already added PagePass with `claude mcp add`?** Remove that entry so Claude doesn't see every tool twice: `claude mcp remove pagepass -s user`. Both use the same sign-in, so you stay signed in.

## Commands

| Command | What it does |
| --- | --- |
| `/pagepass:login` | Connect Claude Code to your PagePass account |
| `/pagepass:status` | Show which account this computer is signed in to |
| `/pagepass:share <file> [rules]` | Share a file, for example `/pagepass:share ./contract.pdf password, expires Friday` |
| `/pagepass:request [what]` | Make a page where people upload files to you |
| `/pagepass:logout` | Disconnect this computer |

You don't need the commands: you can also ask in your own words ("send this deck to Sam with a password").

## Sign in

`/pagepass:login` shows you a link and four words:

1. Open the link in a browser where you're signed in to PagePass.
2. Type the four words when the page asks. They prove the request came from your Claude Code, so don't approve a link someone sent you.
3. Choose **Approve**.

PagePass emails you each time an agent connects. You can see and disconnect agents under **Account settings → Security → AI agents**. A connection ends after 30 days without use.

The sign-in is kept in your operating system's keychain (Windows Credential Manager, macOS Keychain, or the Secret Service on Linux).

## How it runs

The plugin installs `@_pagepass/mcp` from npm into its own data folder and starts it from there, so Claude Code connects in about a second. It checks npm for a new version at most once a day, in the background, and uses it from the next start. The first start, before anything is installed, runs through `npx` and takes a few seconds longer.

If your antivirus or company network inspects HTTPS traffic, Node.js can fail with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. On Node.js 22.15 or later the plugin also trusts your operating system's certificate store, as browsers do. Certificates are still checked. Set `PAGEPASS_SYSTEM_CA=0` to turn this off.

## Other AI apps

The plugin is for Claude Code. In Claude Desktop, Cursor, Windsurf or any other app that supports MCP, use the [PagePass MCP server](https://www.npmjs.com/package/@_pagepass/mcp) directly. It has the same tools and the same sign-in, and its README explains how to add it to each app. You can also check it before signing in: `npx -y @_pagepass/mcp selftest` runs its encryption against fixed test vectors.

## Licence

MIT.
