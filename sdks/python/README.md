# saar-sdk

<p align="center"><img src="https://saar.heossi.com/brand/saar-banner.png" alt="Saar: Lossless Compression Engine" width="680"></p>

Python client for Saar: Lossless Compression Engine, a byte-exact lossless compressor.

Website and documentation: <https://saar.heossi.com> ·
[Developers](https://saar.heossi.com/developers) ·
[Pricing and free trial](https://saar.heossi.com/platform/pricing)

This package is a thin wrapper over the Saar command-line interface. It does
not reimplement the codec: it invokes the installed `saar` binary and decodes
the JSON it prints, so one implementation stays authoritative and the SDK
behaves the same as the desktop application.

## Install

```bash
pip install saar-sdk
```

The Saar CLI must be installed separately and reachable as `saar` on `PATH`, or
via `SAAR_BIN`.

## Use

```python
from saar_sdk import SaarClient

client = SaarClient()                  # SAAR_BIN, else saar on PATH
result = client.compress("report.pdf") # -> report.pdf.saar

assert client.verify(result.output).ok
client.decompress(result.output, "restored.pdf")
```

## Contract

| Operation                        | Behaviour                               |
| -------------------------------- | --------------------------------------- |
| `version()`                      | CLI version string                      |
| `compress(input, output=None)`   | Default output is `<input>.saar`        |
| `decompress(input, output=None)` | Default strips `.saar`                  |
| `verify(input)`                  | Round-trip integrity check; `result.ok` |
| `detect(input)`                  | Detected modality, without compressing  |
| `info(input)`                    | Describe an existing artifact           |

Failures raise `SaarCommandError`, which carries the argv, the exit code and
stderr. An existing output file is never overwritten: the CLI refuses and the
SDK propagates that refusal.

## Supported versions

Only the latest release of `saar-sdk` is supported. Every fix, including every
security fix, ships in a new release and is not backported. Earlier releases
stay published but are unsupported: upgrade to receive fixes. Past releases
are never unpublished, deleted or hidden because a newer one exists. A release
is deprecated only for a known vulnerability or a defect that makes it
unusable, with a pointer to the fixing release, through PyPI's own
deprecation mechanism, and a deprecated release stays installable.

## Licence

Apache-2.0 for this client library. The Saar engine, CLI and file formats
remain proprietary and are licensed separately. See `NOTICE`.
