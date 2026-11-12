// Run with:  npm test 
// Uses a fake safeStorage so no Electron window is needed.

const test = require("node:test");
const assert = require("node:assert/strict");
const {createSecretStore, PREFIX} = require("./secrets");

// A fake that, like some real platforms, does NOT detect tampering by itself:
// flipping a byte of the ciphertext just changes the decrypted text.
function fakeSafeStorage({available = true} = {}) {
	const mask = (buf) => Buffer.from(buf.map((b) => b ^ 0x5a));
	return {
		isEncryptionAvailable: () => available,
		encryptString: (text) => mask(Buffer.from(text, "utf8")),
		decryptString: (buf) => mask(buf).toString("utf8"),
	};
}

const KEY = "sk-or-v1-0123456789abcdef";
const store = () => createSecretStore(fakeSafeStorage());

// Change one byte of the stored value, keeping the "enc:v1:" prefix valid.
function tamper(stored, index = 5) {
	const bytes = Buffer.from(stored.slice(PREFIX.length), "base64");
	bytes[index] ^= 0xff;
	return PREFIX + bytes.toString("base64");
}

test("decrypting returns the original key", () => {
	const {encryptSecret, decryptSecret} = store();
	assert.equal(decryptSecret(encryptSecret(KEY)), KEY);
});

test("round-trips unicode and long values, including colons", () => {
	const {encryptSecret, decryptSecret} = store();
	for (const secret of ["pässwörd-🔑", "a".repeat(5000), "has:colons:inside:it"]) {
		assert.equal(decryptSecret(encryptSecret(secret)), secret);
	}
});

test("the stored value is a prefixed string that does not contain the key", () => {
	const stored = store().encryptSecret(KEY);
	assert.equal(typeof stored, "string");
	assert.ok(stored.startsWith(PREFIX));
	assert.ok(!stored.includes(KEY));
});

test("a tampered value fails to decrypt", () => {
	const {encryptSecret, decryptSecret} = store();
	const stored = encryptSecret(KEY);
	const byteLength = Buffer.from(stored.slice(PREFIX.length), "base64").length;
	for (const index of [0, 5, 40, 70, byteLength - 1]) {
		assert.throws(() => decryptSecret(tamper(stored, index)), /integrity check|Could not decrypt/);
	}
});

test("a truncated or garbage value fails", () => {
	const {encryptSecret, decryptSecret} = store();
	const stored = encryptSecret(KEY);
	assert.throws(() => decryptSecret(stored.slice(0, PREFIX.length + 8)));
	assert.throws(() => decryptSecret(PREFIX + "not-base64-!!!"));
	assert.throws(() => decryptSecret(PREFIX));
});

test("a value without the prefix is rejected, such as the old placeholder", () => {
	const {decryptSecret} = store();
	assert.throws(() => decryptSecret("TODO-encrypted-key"), /Not an encrypted value/);
	assert.throws(() => decryptSecret(undefined), /Not an encrypted value/);
});

test("an error from the underlying decrypt is turned into a clear message", () => {
	const broken = fakeSafeStorage();
	broken.decryptString = () => {
		throw new Error("Decryption failed");
	};
	const {encryptSecret, decryptSecret} = createSecretStore(broken);
	assert.throws(() => decryptSecret(encryptSecret(KEY)), /different user or computer/);
});

test("fails loudly when secure storage is unavailable, never storing plaintext", () => {
	const {encryptSecret, decryptSecret} = createSecretStore(fakeSafeStorage({available: false}));
	assert.throws(() => encryptSecret(KEY), /not available/);
	assert.throws(() => decryptSecret(PREFIX + "AAAA"), /not available/);
});

test("rejects empty and non-string input", () => {
	const {encryptSecret} = store();
	for (const bad of ["", undefined, null, 42, {}]) {
		assert.throws(() => encryptSecret(bad), TypeError);
	}
});