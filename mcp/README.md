# Saar MCP server

The Saar MCP server exposes lossless file compression and decompression through
an installed Saar native CLI. It does not contain the compression implementation.

Website and documentation: <https://saar.heossi.com> ·
[Developers](https://saar.heossi.com/developers) ·
[Pricing and free trial](https://saar.heossi.com/platform/pricing)

Requires Node.js 26.13.0 or later within 26.x (`engines.node: ^26.13.0`) and Saar 1.0.0 or later `saar_native`. Set `SAAR_NATIVE_BINARY` to
the executable path. File access defaults to the current directory. Set
`SAAR_ALLOWED_ROOTS` to an OS-path-delimited list of permitted roots.

```bash
npm install -g @heossihq/saar-mcp
```

| Variable               | Meaning                                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| `SAAR_NATIVE_BINARY`   | `saar_native` executable that compresses and decompresses (default: `saar_native` on `PATH`) |
| `SAAR_CLI`             | `saar` CLI that reports the licence (default: `saar` on `PATH`)                              |
| `SAAR_ALLOWED_ROOTS`   | Delimited list of permitted directories (default: current directory)                         |
| `SAAR_REQUIRE_LICENSE` | `1` refuses the file tools without a valid licence                                           |

Tools: `saar_compress_file`, `saar_decompress_file`, `saar_version`, and
`saar_license_status`.

## Supported versions

Only the latest release of `@heossihq/saar-mcp` is supported. Every fix, including every
security fix, ships in a new release and is not backported. Earlier releases
stay published but are unsupported: upgrade to receive fixes. Past releases
are never unpublished, deleted or hidden because a newer one exists. A release
is deprecated only for a known vulnerability or a defect that makes it
unusable, with a pointer to the fixing release, through npm's own
deprecation mechanism, and a deprecated release stays installable.

## Local licence

The server does not verify licences itself. It asks the `saar` CLI
(`saar license status`), which reads `SAAR_LICENSE_KEY` or `~/.saar/license.json`
(created by `saar license activate`). Without a licence it runs in evaluation
mode and reports that state.

Set `SAAR_REQUIRE_LICENSE=1` to require a valid licence with the `mcp` feature
before the file tools run.

## Client configuration

Templates for Claude Desktop, Cursor, VS Code and OpenCode are in
[`configs`](./configs). Each runs `saar-mcp` from `npm install -g`; set
`SAAR_NATIVE_BINARY` and `SAAR_ALLOWED_ROOTS` to your own paths.
