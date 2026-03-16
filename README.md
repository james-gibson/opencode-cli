# OpenCode Debug CLI

A command-line interface for debugging and interacting with the OpenCode SDK.

## Launching a Local Server

Run the CLI and use the `serve` command to launch a local OpenCode server rooted at the current directory. The server will use a DNS name in the format `<folderName>.<host>` where:

- `<folderName>` is the current working directory's folder name.
- `<host>` is derived from the base URL of the remote or local server.

Example usage:

```
ocd> serve
```

If a remote server is active, the CLI will connect to it automatically. Otherwise, it will launch the local server with the DNS name.

You can also use `use-local` and `use-remote` commands to switch the active client in the REPL.

---

Other commands are available for session management, skill execution, server status, and more.

Type `help` in the CLI to see all commands.
