// Protocol tests for the Saar MCP server that need no Saar installation.
//
// They run the built server (dist/index.js) over stdio with the saar_native
// binary and the saar CLI both absent, which is how a machine without Saar,
// and the Dockerfile in this folder, sees it. The byte-for-byte compress and
// restore round trip needs the proprietary saar_native and is covered by the
// release smoke test in the main Saar repository.
//
// Run: npm run build && node --test test/
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const { version } = JSON.parse(
	readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

/** Start the server in a fresh directory and return a JSON-RPC client. */
function start(env = {}) {
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "saar-mcp-test-")));
	const child = spawn(process.execPath, [server], {
		cwd: dir,
		env: {
			...process.env,
			SAAR_NATIVE_BINARY: join(dir, "missing-saar_native"),
			SAAR_CLI: join(dir, "missing-saar"),
			SAAR_ALLOWED_ROOTS: dir,
			SAAR_REQUIRE_LICENSE: "",
			...env(dir),
		},
		stdio: ["pipe", "pipe", "pipe"],
	});
	const replies = new Map();
	let buffer = "";
	child.stdout.setEncoding("utf8");
	child.stdout.on("data", (chunk) => {
		buffer += chunk;
		for (let nl = buffer.indexOf("\n"); nl >= 0; nl = buffer.indexOf("\n")) {
			const message = JSON.parse(buffer.slice(0, nl));
			buffer = buffer.slice(nl + 1);
			if (message.id !== undefined) replies.get(message.id)?.(message);
		}
	});
	let nextId = 1;
	const request = (method, params) =>
		new Promise((ok, fail) => {
			const id = nextId++;
			const timer = setTimeout(
				() => fail(new Error(`${method} timed out`)),
				30000,
			);
			replies.set(id, (message) => {
				clearTimeout(timer);
				ok(message);
			});
			child.stdin.write(
				`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`,
			);
		});
	const call = async (name, args = {}) =>
		(await request("tools/call", { name, arguments: args })).result;
	const open = async () => {
		const init = await request("initialize", {
			protocolVersion: "2025-06-18",
			capabilities: {},
			clientInfo: { name: "saar-mcp-test", version: "1" },
		});
		child.stdin.write(
			`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`,
		);
		return init.result;
	};
	const close = () => {
		child.kill();
		rmSync(dir, { recursive: true, force: true });
	};
	return { dir, request, call, open, close };
}

const text = (result) => result?.content?.[0]?.text ?? "";

test("the server build exists", () => {
	assert.ok(existsSync(server), `run npm run build first: ${server}`);
});

test("initialize, tools/list and saar_version work without Saar installed", async () => {
	const s = start(() => ({}));
	try {
		const init = await s.open();
		assert.deepEqual(init.serverInfo, {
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
		const tools = (await s.request("tools/list", {})).result.tools
			.map((tool) => tool.name)
			.sort();
		assert.deepEqual(tools, [
			"saar_compress_file",
			"saar_decompress_file",
			"saar_license_status",
			"saar_version",
		]);
		const reported = JSON.parse(text(await s.call("saar_version")));
		assert.equal(reported.version, version);
		assert.deepEqual(reported.allowedRoots, [s.dir]);
		assert.equal(reported.requireLicense, false);
		assert.equal(reported.license.valid, false);
	} finally {
		s.close();
	}
});

test("saar_license_status reports no valid licence when the saar CLI is missing", async () => {
	const s = start(() => ({}));
	try {
		await s.open();
		const status = JSON.parse(text(await s.call("saar_license_status")));
		assert.equal(status.valid, false);
		// A CLI that cannot be started is "unavailable", never "unknown": the
		// caller must be told to install or point SAAR_CLI at the CLI.
		assert.equal(status.reason, "unavailable");
		assert.match(status.message, /missing-saar/);
		assert.match(status.message, /ENOENT/);
	} finally {
		s.close();
	}
});

test("saar_license_status reports unavailable when the saar CLI prints nothing", async () => {
	const s = start((dir) => {
		const path = join(dir, "silent-saar");
		writeFileSync(path, "#!/bin/sh\nexit 3\n", { mode: 0o755 });
		return { SAAR_CLI: path };
	});
	try {
		await s.open();
		const status = JSON.parse(text(await s.call("saar_license_status")));
		assert.equal(status.valid, false);
		assert.equal(status.reason, "unavailable");
	} finally {
		s.close();
	}
});

test("file tools report a missing saar_native and leave no output behind", async () => {
	const s = start(() => ({}));
	try {
		await s.open();
		const input = join(s.dir, "input.txt");
		writeFileSync(input, "Saar MCP test\n".repeat(100));
		const before = readdirSync(s.dir).sort();
		const result = await s.call("saar_compress_file", {
			inputPath: input,
			outputPath: join(s.dir, "input.txt.saar"),
		});
		assert.equal(result.isError, true);
		assert.match(text(result), /missing-saar_native/);
		assert.match(text(result), /ENOENT/);
		assert.deepEqual(readdirSync(s.dir).sort(), before);
	} finally {
		s.close();
	}
});

test("a path outside SAAR_ALLOWED_ROOTS is refused", async () => {
	const s = start(() => ({}));
	const outside = realpathSync(mkdtempSync(join(tmpdir(), "saar-mcp-out-")));
	try {
		await s.open();
		const input = join(s.dir, "input.txt");
		writeFileSync(input, "x");
		const result = await s.call("saar_compress_file", {
			inputPath: input,
			outputPath: join(outside, "escape.saar"),
		});
		assert.equal(result.isError, true);
		assert.match(text(result), /outside SAAR_ALLOWED_ROOTS/);
		assert.equal(existsSync(join(outside, "escape.saar")), false);
	} finally {
		s.close();
		rmSync(outside, { recursive: true, force: true });
	}
});

/** A stand-in for `saar license status` that reports the given features. */
function licenceCli(dir, features) {
	const path = join(dir, "saar");
	const status = JSON.stringify({ valid: true, claims: { features } });
	writeFileSync(path, `#!/bin/sh\ncat <<'JSON'\n${status}\nJSON\n`, {
		mode: 0o755,
	});
	return path;
}

for (const [features, refused] of [
	[["cli", "sdk"], true],
	[["mcp"], false],
	[["*"], false],
]) {
	test(`SAAR_REQUIRE_LICENSE=1 with features ${JSON.stringify(features)} ${refused ? "refuses" : "admits"} file tools`, async () => {
		const s = start((dir) => ({
			SAAR_CLI: licenceCli(dir, features),
			SAAR_REQUIRE_LICENSE: "1",
		}));
		try {
			await s.open();
			const result = await s.call("saar_compress_file", {
				inputPath: join(s.dir, "missing.bin"),
				outputPath: join(s.dir, "missing.saar"),
			});
			assert.equal(result.isError, true);
			if (refused)
				assert.match(text(result), /does not include the mcp feature/);
			else {
				assert.doesNotMatch(text(result), /mcp feature|licence is required/);
				assert.match(text(result), /ENOENT/);
			}
		} finally {
			s.close();
		}
	});
}
