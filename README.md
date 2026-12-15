<p align="center"><img src="./assets/saar-banner.png" alt="Saar: Lossless Compression Engine" width="680"></p>

# Saar: Lossless Compression Engine

**Content-aware lossless compression, delivered as an embeddable engine.**

Saar is a proprietary lossless compression engine from [HEOSSI](https://heossi.com). It is not a general-purpose archive format and it is not open source: the codec is licensed, the integration surfaces are documented here.

This repository holds Saar's open integration code: the full source of the Saar MCP server (Apache-2.0, in [`mcp/`](./mcp)), the client SDKs in [`sdks/`](./sdks), client configuration and usage guidance. It does **not** contain the compression engine, which is proprietary and licensed separately.

[Website](https://saar.heossi.com) | [Customer portal](https://portal.saar.heossi.com) | [Licensing](#licensing) | [MCP server](#mcp-server)

## What Saar is

- **Content-aware lossless compression**: the encoder selects a mode per input rather than applying one fixed algorithm.
- **Embeddable**: a TypeScript library and file CLI, plus an independently implemented C11 SDK and stdin/stdout CLI, with interoperability tests between them.
- **Licensed, not open source**: commercial use runs on signed licence tokens issued through the portal, verified by the TypeScript and native verifiers. A signed revocation list is enforced locally.
- **Byte-exact round trips**: every encoder mode decodes to the original bytes; interoperability is exercised in both directions between the TypeScript and native implementations.

The public workload-class matrix and dated measurements live with the product documentation, not in this repository. Where performance is quoted, it is quoted with its measurement date and workload.

## MCP server

`@heossihq/saar-mcp` exposes Saar through the Model Context Protocol. Its complete source is in this repository, in [`mcp/src/index.ts`](./mcp/src/index.ts), under Apache-2.0. It is a thin server: it does **not** contain the compressor, it drives an installed Saar native CLI.

Build and run it from this repository:

```bash
cd mcp
npm install && npm run build
node --test test/          # protocol tests; no Saar installation needed
docker build -t saar-mcp . # or run it in a container
docker run -i --rm saar-mcp
```

The `dist/` built from this source is the code published on npm. Without `saar_native` installed, the server still starts and answers `initialize` and `tools/list`; `saar_version` and `saar_license_status` report that no engine or licence is present, and the two file tools return an error naming the missing `saar_native`.

It is published on npm as [`@heossihq/saar-mcp`](https://www.npmjs.com/package/@heossihq/saar-mcp) and listed in the Official MCP Registry as `io.github.heossihq/saar`:

```bash
npm install -g @heossihq/saar-mcp
```

| Tool                   | Purpose                                          |
| ---------------------- | ------------------------------------------------ |
| `saar_compress_file`   | Compress a file through the installed native CLI |
| `saar_decompress_file` | Restore a compressed file                        |
| `saar_version`         | Report the engine and CLI versions in use        |
| `saar_license_status`  | Report the current licence state                 |

Requirements: **Node.js 26.13.0 or later within 26.x** (`engines.node: ^26.13.0`) and Saar `saar_native` **1.0.0 or later**.

Configuration:

| Variable               | Meaning                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `SAAR_NATIVE_BINARY`   | `saar_native` executable that compresses and decompresses (default: `saar_native` on `PATH`)      |
| `SAAR_CLI`             | `saar` CLI that reports the licence (default: `saar` on `PATH`)                                   |
| `SAAR_ALLOWED_ROOTS`   | OS-path-delimited list of directories the file tools may touch; defaults to the current directory |
| `SAAR_REQUIRE_LICENSE` | Set to `1` to refuse file operations without a valid licence bearing the `mcp` feature            |

The server does not verify licences itself: it asks the `saar` CLI, which reads `SAAR_LICENSE_KEY` or `~/.saar/license.json` (created by `saar license activate`). Without a licence the server runs in evaluation mode and reports that state through `saar_license_status` rather than pretending to be licensed.

Client configuration templates are in [`mcp/configs`](./mcp/configs).

## SDKs

Client libraries for six languages live in [`sdks/`](./sdks). Each one invokes the
installed `saar_native` executable and reads the JSON it prints; none of them
contains, links or reproduces the codec. They are integration layers, and they are
licensed separately from the engine.

| Language | Install                                                                       | Directory                      |
| -------- | ----------------------------------------------------------------------------- | ------------------------------ |
| Python   | `pip install saar-sdk`                                                        | [`sdks/python`](./sdks/python) |
| Rust     | `cargo add saar-sdk`                                                          | [`sdks/rust`](./sdks/rust)     |
| .NET     | `dotnet add package Heossi.Saar`                                              | [`sdks/dotnet`](./sdks/dotnet) |
| JVM      | `com.heossi:saar-sdk` (Maven Central, pending namespace verification)         | [`sdks/jvm`](./sdks/jvm)       |
| Go       | `go get github.com/heossihq/saar-public/sdks/go`                              | [`sdks/go`](./sdks/go)         |
| Swift    | `.package(url: "https://github.com/heossihq/saar-public.git", from: "1.3.0")` | [`sdks/swift`](./sdks/swift)   |

Go and Swift resolve from this repository directly, which is why the sources are
here. Swift Package Manager needs the manifest at the repository root, so
[`Package.swift`](./Package.swift) points into `sdks/swift`.

**Licence boundary.** This repository, including the client libraries in `sdks/`
and the MCP server in `mcp/`, is Apache-2.0: see [`LICENSE`](./LICENSE) and
[`NOTICE`](./NOTICE). The Saar
engine, the CLI, the container and stream formats, and the methods described in
Saar research publications remain proprietary, and nothing in the Apache licence
grants rights to them.

## Editor and agent surfaces

| Surface           | Where                                                                                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VS Code extension | [`extensions/vscode`](./extensions/vscode), installed from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=heossi.saar). Source is not published. |
| MCP server        | [`mcp`](./mcp), configuration for Claude Desktop, Cursor, OpenCode and VS Code.                                                                                         |
| Brand assets      | [`assets`](./assets).                                                                                                                                                   |

## Assets

Brand assets for listings and documentation: [`assets/saar-logo.png`](./assets/saar-logo.png)
and [`assets/saar-icon.png`](./assets/saar-icon.png).

## Licensing

Five NIST-tiered local licences (Personal, Developer, Business, Enterprise and Government) are issued through the [portal](https://portal.saar.heossi.com) as QNSI-signed tokens. SDK and OEM licensing is arranged separately.

The engine is proprietary. This repository is Apache-2.0 ([`LICENSE`](./LICENSE)), but that licence covers only what is here: the engine is not in this repository, nothing here grants a licence to the codec, and its absence is intentional rather than incomplete. See [`ENGINE-LICENSE.md`](./ENGINE-LICENSE.md). The Saar and HEOSSI names and the brand assets are trademarks and are not licensed under Apache-2.0.

## Supported versions

Only the latest release of each published Saar package (the SDKs, `@heossihq/saar-mcp` and the VS Code extension) is supported. Every fix, including every security fix, ships in a new release and is not backported. Earlier releases stay published but unsupported: upgrade to receive fixes.

Past releases are never unpublished, deleted or hidden because a newer one exists. A release is deprecated only for a known vulnerability or an unusable defect, with a pointer to the fix, using the registry's own mechanism; deprecated releases stay installable. Go module tags (for example `sdks/go/v1.3.0`) and SwiftPM tags (for example `1.3.0`) in this repository are never deleted or moved.

## Security

Report vulnerabilities privately as described in [SECURITY.md](./SECURITY.md). Do not open a public issue for a suspected vulnerability.

## Trademarks

Saar and HEOSSI are trademarks of HEOSSI (Pte.) Ltd.
