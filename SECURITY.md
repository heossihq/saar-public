# Security policy

## Supported versions

Only the latest release of each published Saar package is supported: the SDKs
(`saar-sdk` on PyPI and crates.io, `Heossi.Saar` on NuGet, `com.heossi:saar-sdk`
on Maven Central, and the Go and Swift modules in this repository), the MCP
server `@heossihq/saar-mcp` on npm and the VS Code extension `heossi.saar`.
Every fix, including every security fix, ships in a new release and is not
backported. Earlier releases stay published but unsupported: upgrade to the
latest release to receive fixes.

Past releases are never unpublished, deleted or hidden because a newer one
exists. A release is deprecated only for a known vulnerability or an unusable
defect, with a pointer to the fixing release, using the registry's own
mechanism; deprecated releases stay installable. Go module tags (for example
`sdks/go/v1.3.0`) and SwiftPM tags (for example `1.3.0`) in this repository are
never deleted or moved.

## Reporting a vulnerability

Report suspected vulnerabilities privately to security@heossi.com. Do not open a
public issue, and do not include exploit details in a public discussion.

Include the affected component (MCP server, native CLI, portal), version, and a
minimal reproduction. We will acknowledge receipt and keep you informed of the
remediation timeline.

## Scope

In scope: the MCP server distributed as `@heossihq/saar-mcp`, the licence
verification path, and the portal at https://portal.saar.heossi.com.

Out of scope: findings that require a compromised host, or that depend on
disabling the licence verifier.
