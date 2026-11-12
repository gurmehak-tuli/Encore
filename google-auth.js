// Google sign-in for the Electron main process
// Claude was used to help write this code

const http = require("node:http");
const crypto = require("node:crypto");
const path = require("node:path");

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly"];
const TIMEOUT_MS = 5 * 60_000;

const base64url = (buf) => buf.toString("base64url");

function createPkce() {
	const verifier = base64url(crypto.randomBytes(32));
	const challenge = base64url(crypto.createHash("sha256").update(verifier).digest());
	return { verifier, challenge };
}

// Resolves with the auth code once Google redirects back to the local server.
function waitForCode(server, expectedState) {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("Google sign-in timed out after 5 minutes.")), TIMEOUT_MS);
		server.on("request", (req, res) => {
			const params = new URL(req.url, "http://127.0.0.1").searchParams;
			if (!params.has("code") && !params.has("error")) {
				res.writeHead(404).end();
				return;
			}
			clearTimeout(timer);
			const error = params.get("error");
			const ok = !error && params.get("state") === expectedState;
			res.writeHead(ok ? 200 : 400, { "Content-Type": "text/plain" });
			res.end(ok ? "Signed in to Encore. You can close this tab." : "Sign-in failed. Return to Encore and try again.");
			if (error) {
				reject(new Error(`Google sign-in was cancelled or denied: ${error}`));
			} else if (!ok) {
				reject(new Error("Google sign-in failed: state mismatch."));
			} else {
				resolve(params.get("code"));
			}
		});
	});
}

async function signInWithGoogle(openUrl) {
	const clientId = process.env.GOOGLE_CLIENT_ID;
	const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
	if (!clientId || !clientSecret) {
		throw new Error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env (see .env.example).");
	}

	const { verifier, challenge } = createPkce();
	const state = base64url(crypto.randomBytes(16));
	const server = http.createServer();
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const redirectUri = `http://127.0.0.1:${server.address().port}`;

	try {
		const authUrl = new URL(AUTH_URL);
		authUrl.search = new URLSearchParams({
			client_id: clientId,
			redirect_uri: redirectUri,
			response_type: "code",
			scope: SCOPES.join(" "),
			code_challenge: challenge,
			code_challenge_method: "S256",
			state,
			access_type: "offline", // ask for a refresh token
			prompt: "consent", // Google only returns a refresh token on consent
		});
		const codePromise = waitForCode(server, state);
		codePromise.catch(() => { }); // if openUrl throws, don't leave the pending timeout as an unhandled rejection
		await openUrl(authUrl.toString());
		const code = await codePromise;

		const res = await fetch(TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				code,
				client_id: clientId,
				client_secret: clientSecret,
				redirect_uri: redirectUri,
				grant_type: "authorization_code",
				code_verifier: verifier,
			}),
		});
		const tokens = await res.json().catch(() => ({}));
		if (!res.ok) {
			throw new Error(`Google token exchange failed (${res.status}): ${tokens.error_description ?? tokens.error ?? "unknown error"}`);
		}
		return tokens;
	} finally {
		server.close();
	}
}

// The id_token comes straight from Google's token endpoint over TLS, so reading it without verifying the signature is fine here.
function emailFromIdToken(idToken) {
	try {
		return JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString()).email;
	} catch {
		return undefined;
	}
}

// Claude was used to help write this code
// Tells Google to cancel the token, so it stops working even if a copy was kept somewhere.
// Revoking either token also revokes the refresh token that goes with it.
async function revokeGoogleToken(token) {
	const res = await fetch(REVOKE_URL, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({ token }),
	});
	// 400 means the token was already expired or revoked, which is what we want anyway.
	if (!res.ok && res.status !== 400) throw new Error(`Google could not revoke the token (${res.status}).`);
}

// MCP server config for Gmail, authenticated as the signed-in user
function gmailMcpServer(accessToken) {
	return {
		command: process.execPath,
		args: [path.join(__dirname, "gmail-mcp-server.js")],
		env: { ELECTRON_RUN_AS_NODE: "1", GMAIL_ACCESS_TOKEN: accessToken },
	};
}

module.exports = { signInWithGoogle, revokeGoogleToken, emailFromIdToken, gmailMcpServer, createPkce, waitForCode };
