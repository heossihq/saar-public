#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, createWriteStream, readFileSync } from "node:fs";
import { access, rename, rm, stat } from "node:fs/promises";
import { delimiter, dirname, isAbsolute, relative, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// One version source: the manifest shipped beside dist/ in the npm package.
const { version } = JSON.parse(
	readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string };

// saar_native does the streaming; the saar CLI is the licence authority
// (`saar license status`). saar_native has no licence command.
const executable = process.env.SAAR_NATIVE_BINARY || "saar_native";
const licenseCli = process.env.SAAR_CLI || "saar";
const roots = (process.env.SAAR_ALLOWED_ROOTS || process.cwd())
	.split(delimiter)
	.filter(Boolean)
	.map((entry) => resolve(entry));

const requireLicense = process.env.SAAR_REQUIRE_LICENSE === "1";

type LicenseState = {
	valid: boolean;
	reason: string;
	message: string;
	detail: Record<string, unknown>;
};

/**
 * Ask the installed CLI for the licence state instead of importing the
 * licensing implementation. That keeps this server free of proprietary code
 * and means licence policy has exactly one authority: the engine itself.
 */
function cliLicenseStatus(): LicenseState {
	try {
		const result = spawnSync(licenseCli, ["license", "status"], {
			encoding: "utf8",
			timeout: 15000,
		});
		// spawnSync reports a CLI that could not be started (ENOENT, EACCES,
		// timeout) in result.error and does not throw, so check it here or the
		// state would be parsed from empty output as reason "unknown".
		if (result.error) {
			return {
				valid: false,
				reason: "unavailable",
				message: `Could not run ${licenseCli}: ${result.error.message}`,
				detail: {},
			};
		}
		const parsed = JSON.parse(result.stdout);
		return {
			valid: parsed.valid === true,
			reason: String(parsed.reason ?? "unknown"),
			message: String(parsed.message ?? ""),
			detail: parsed as Record<string, unknown>,
		};
	} catch {
		return {
			valid: false,
			reason: "unavailable",
			message: `Could not read licence status from ${licenseCli}.`,
			detail: {},
		};
	}
}

let license: LicenseState = cliLicenseStatus();
if (!license.valid && requireLicense) {
	console.error(
		`Saar MCP: a local licence is required (${license.reason}): ${license.message}`,
	);
	process.exit(1);
}
if (!license.valid) {
	console.error(
		`Saar MCP: no valid local licence (${license.reason}); running in evaluation mode. Set SAAR_LICENSE_KEY or run \`saar license activate\`.`,
	);
}

function requireEntitlement(): void {
	if (!requireLicense) return;
	const state = cliLicenseStatus();
	if (!state.valid)
		throw new Error(
			`A Saar local licence is required (${state.reason}). Set SAAR_LICENSE_KEY or run \`saar license activate\`.`,
		);
	// The CLI verified the token; the claims it returns say what it covers.
	// saar_native, which runs the file operations, does not check licences, so
	// the mcp feature is enforced here.
	const claims = state.detail.claims as { features?: unknown } | undefined;
	const features = Array.isArray(claims?.features) ? claims.features : [];
	if (!features.includes("mcp") && !features.includes("*"))
		throw new Error(
			"The Saar licence does not include the mcp feature required by SAAR_REQUIRE_LICENSE=1.",
		);
}

function permitted(path: string): string {
	const absolute = resolve(path);
	if (
		!roots.some((root) => {
			const child = relative(root, absolute);
			return child === "" || (!child.startsWith("..") && !isAbsolute(child));
		})
	)
		throw new Error(`Path is outside SAAR_ALLOWED_ROOTS: ${path}`);
	return absolute;
}

async function runFile(
	command: string,
	inputPath: string,
	outputPath: string,
	extra: string[] = [],
) {
	const input = permitted(inputPath),
		output = permitted(outputPath);
	await stat(input);
	await access(dirname(output));
	try {
		await stat(output);
		throw new Error(`Output already exists: ${output}`);
	} catch (error: unknown) {
		if (
			!(
				error &&
				typeof error === "object" &&
				"code" in error &&
				error.code === "ENOENT"
			)
		)
			throw error;
	}
	const temporary = `${output}.saar-${process.pid}-${Date.now()}.tmp`;
	const child = spawn(executable, [command, ...extra], {
		stdio: ["pipe", "pipe", "pipe"],
	});
	let stderr = "";
	child.stderr.setEncoding("utf8");
	child.stderr.on("data", (chunk) => {
		stderr += chunk;
	});
	try {
		const exited = new Promise<void>((ok, fail) => {
			child.once("error", fail);
			child.once("close", (code) =>
				code === 0
					? ok()
					: fail(new Error(stderr.trim() || `Saar exited ${code}`)),
			);
		});
		await Promise.all([
			pipeline(createReadStream(input), child.stdin),
			pipeline(
				child.stdout,
				createWriteStream(temporary, { flags: "wx", mode: 0o600 }),
			),
			exited,
		]);
		await rename(temporary, output);
		return { input, output, outputBytes: (await stat(output)).size };
	} catch (error) {
		child.kill();
		await rm(temporary, { force: true });
		throw error;
	}
}

const server = new McpServer({
	name: "saar",
	title: "Saar: Lossless Compression Engine",
	version,
	websiteUrl: "https://saar.heossi.com/developers",
	icons: [
		{
			src: "https://saar.heossi.com/brand/saar-mark.png",
			mimeType: "image/png",
			sizes: ["1024x1024"],
		},
	],
});
server.tool(
	"saar_compress_file",
	"Compress one file losslessly to a checked Saar stream. Writes a new output file and never overwrites an existing one. Returns JSON with the input, output and byte counts.",
	{
		inputPath: z
			.string()
			.describe(
				"Absolute path to the input file. Must be inside SAAR_ALLOWED_ROOTS.",
			),
		outputPath: z
			.string()
			.describe(
				"Absolute path for the new .saar output. Must be inside SAAR_ALLOWED_ROOTS and must not already exist.",
			),
		profile: z
			.enum(["fast", "ratio", "full"])
			.default("full")
			.describe(
				"fast is quicker and bounded; ratio/full trade speed for smaller output.",
			),
	},
	async ({ inputPath, outputPath, profile }) => {
		requireEntitlement();
		return {
			content: [
				{
					type: "text",
					text: JSON.stringify(
						await runFile("stream-compress", inputPath, outputPath, [
							"--profile",
							profile,
						]),
					),
				},
			],
		};
	},
);
server.tool(
	"saar_decompress_file",
	"Verify and decompress a checked Saar stream. Writes a new output file and never overwrites an existing one. Returns JSON with the input, output and byte counts.",
	{
		inputPath: z
			.string()
			.describe(
				"Absolute path to the .saar input. Must be inside SAAR_ALLOWED_ROOTS.",
			),
		outputPath: z
			.string()
			.describe(
				"Absolute path for the restored file. Must be inside SAAR_ALLOWED_ROOTS and must not already exist.",
			),
		maxOutputBytes: z
			.number()
			.int()
			.positive()
			.default(268435456)
			.describe(
				"Maximum decoded output size in bytes. Bounds memory/disk use for corrupt or malicious archives.",
			),
	},
	async ({ inputPath, outputPath, maxOutputBytes }) => {
		requireEntitlement();
		return {
			content: [
				{
					type: "text",
					text: JSON.stringify(
						await runFile("stream-decompress", inputPath, outputPath, [
							"--max-output-bytes",
							String(maxOutputBytes),
						]),
					),
				},
			],
		};
	},
);
server.tool(
	"saar_version",
	"Report the Saar MCP wrapper configuration, licence state and whether the mcp feature is enforced.",
	{},
	async () => ({
		content: [
			{
				type: "text",
				text: JSON.stringify({
					version,
					executable,
					licenseCli,
					allowedRoots: roots,
					requireLicense,
					license: license.valid
						? license.detail
						: { valid: false, reason: license.reason },
				}),
			},
		],
	}),
);
server.tool(
	"saar_license_status",
	"Report the local Saar licence, plan, features, expiry and whether it is a hybrid Ed25519 + ML-DSA-87 token.",
	{},
	async () => {
		license = cliLicenseStatus();
		return {
			content: [
				{
					type: "text",
					text: JSON.stringify(
						license.valid
							? { valid: true, summary: license.detail }
							: {
									valid: false,
									reason: license.reason,
									message: license.message,
								},
					),
				},
			],
		};
	},
);
await server.connect(new StdioServerTransport());
