// Lists the models a provider has, using the OpenAI-compatible GET /models route.
// Runs in the main process so an encrypted API key can be decrypted first.
// Same logic as frontend/src/data/listModels.ts.

const TIMEOUT_MS = 10_000;

async function listModels(baseUrl, apiKey) {
	const url = baseUrl.replace(/\/+$/, "") + "/models";
	const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};

	let res;
	try {
		res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
	} catch {
		throw new Error(`Could not reach ${url}. Check that the server is running.`);
	}
	if (!res.ok) throw new Error(`Could not load models (${res.status}) from ${url}`);

	const data = await res.json().catch(() => null);
	if (!Array.isArray(data?.data)) throw new Error("The provider did not return a model list.");
	const ids = data.data.map((m) => m?.id).filter((id) => typeof id === "string" && id.length > 0);
	return [...new Set(ids)].sort((a, b) => a.localeCompare(b));
}

module.exports = { listModels };
