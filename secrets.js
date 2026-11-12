// Encrypts and decrypts secrets (API keys now, helper can be used for Google refresh tokens)
// using Electron's safeStorage, which protects the data with the operating
// system's own login protection (DPAPI on Windows, Keychain on macOS).
// Stored format:  "enc:v1:" + base64(encrypt("<sha256 of secret>:<secret>"))
// The hash inside the encrypted envelope means a modified value is rejected
// even on platforms where safeStorage alone would return garbage instead of failing.
//
// createSecretStore takes safeStorage as a parameter so tests can run in plain
// Node with a fake. getSecrets() is the one the app uses.

const crypto = require("node:crypto");

const PREFIX = "enc:v1:";
const HASH_LENGTH = 64; // sha256 as hex

const sha256 = (text) => crypto.createHash("sha256").update(text, "utf8").digest("hex");

function createSecretStore(safeStorage) {
	function requireAvailable() {
		if (!safeStorage.isEncryptionAvailable()) {
			throw new Error(
				"Secure storage is not available, so the secret can't be encrypted. " +
					"(On Linux, install and unlock a system keyring.)",
			);
		}
	}

	// Returns a string that is safe to store in the database.
	function encryptSecret(plain) {
		if (typeof plain !== "string" || plain.length === 0) {
			throw new TypeError("encryptSecret needs a non-empty string");
		}
		requireAvailable();
		const envelope = `${sha256(plain)}:${plain}`;
		return PREFIX + safeStorage.encryptString(envelope).toString("base64");
	}

	// Returns the original secret, or throws if the value is not ours, can't be
	// decrypted here, or was modified.
	function decryptSecret(stored) {
		if (typeof stored !== "string" || !stored.startsWith(PREFIX)) {
			throw new Error('Not an encrypted value (missing the "enc:v1:" prefix)');
		}
		requireAvailable();

		let envelope;
		try {
			envelope = safeStorage.decryptString(Buffer.from(stored.slice(PREFIX.length), "base64"));
		} catch {
			throw new Error(
				"Could not decrypt the value. It may be corrupted, or it was encrypted by a different user or computer.",
			);
		}

		const split = envelope.indexOf(":");
		const hash = envelope.slice(0, split);
		const plain = envelope.slice(split + 1);
		if (split !== HASH_LENGTH || hash !== sha256(plain)) {
			throw new Error("Encrypted value failed its integrity check (it was modified)");
		}
		return plain;
	}

	return {encryptSecret, decryptSecret};
}

// The shared store for the app. safeStorage needs the app to be ready, so build it on first use.
let shared;
function getSecrets() {
	if (!shared) {
		const {safeStorage} = require("electron/main");
		shared = createSecretStore(safeStorage);
	}
	return shared;
}

module.exports = {createSecretStore, getSecrets, PREFIX};