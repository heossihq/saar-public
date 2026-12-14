# saar-sdk

<p align="center"><img src="https://saar.heossi.com/brand/saar-banner.png" alt="Saar: Lossless Compression Engine" width="680"></p>

Rust client for Saar: Lossless Compression Engine, a byte-exact lossless compressor.

Website and documentation: <https://saar.heossi.com> ·
[Developers](https://saar.heossi.com/developers) ·
[Pricing and free trial](https://saar.heossi.com/platform/pricing)

A thin wrapper over the Saar command-line interface. It does not reimplement
the codec: it invokes the installed `saar` binary and reads the JSON it prints,
so one implementation stays authoritative.

```rust
use saar_sdk::Client;

let client = Client::new(None)?;              // SAAR_BIN, else saar on PATH
let compressed = client.compress("report.pdf".as_ref(), None)?;
client.decompress(&compressed.output.unwrap(), Some("restored.pdf".as_ref()))?;
# Ok::<(), saar_sdk::Error>(())
```

`Client::new(None)` resolves `SAAR_BIN` first, then `saar` on `PATH`. Failures
surface as `Error::Command` carrying argv, exit code and stderr. An existing
output file is never overwritten.

## Supported versions

Only the latest release of `saar-sdk` is supported. Every fix, including every
security fix, ships in a new release and is not backported. Earlier releases
stay published but are unsupported: upgrade to receive fixes. Past releases
are never unpublished, deleted or hidden because a newer one exists. A release
is deprecated only for a known vulnerability or a defect that makes it
unusable, with a pointer to the fixing release, through crates.io's own
deprecation mechanism, and a deprecated release stays installable.

## Licence

Apache-2.0 for this client library. The Saar engine, CLI and file formats
remain proprietary and are licensed separately. See `NOTICE`.
