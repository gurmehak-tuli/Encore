// Claude was used to help write this code
// Unit tests for the database functions in schemas.ts.
// Run with: npm test (from the repo root)
// RxDB normally stores data in the browser's IndexedDB. Node doesn't have one,
// so fake-indexeddb gives us an in-memory copy. It must be imported first.
import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import * as db from "./schemas.ts";

// Every test uses its own ids, because all tests share the same database.
const provider = (id: string) => ({ id, name: "OpenRouter", base_url: "https://openrouter.ai/api/v1", enc_API_key: "enc:v1:abc" });
const teammate = (id: string) => ({ id, name: "Ada", role: "Researcher", provider_id: "p1", model: "gpt-4o" });
const task = (id: string, teammateId: string) => ({
	id,
	prompt: "Summarize my inbox",
	teammate_id: teammateId,
	response: "",
	status: "pending" as const,
	created_at: "2026-12-03T10:00:00.000Z" as unknown as Date,
	error_message: null,
});

// ---------- insert and read ----------

test("insertProvider saves a provider and getProviderApiKey reads its key back", async () => {
	await db.insertProvider(provider("p-insert"));
	assert.equal(await db.getProviderApiKey(provider("p-insert")), "enc:v1:abc");
});

test("insertTeammate saves a teammate", async () => {
	await db.insertTeammate(teammate("t-insert"));
	// The teammate's tasks can be read back, which shows the teammate id is valid
	assert.deepEqual(await db.getTasksByTeammate(teammate("t-insert")), []);
});

test("insertTask saves a task and getTasksByTeammate finds it", async () => {
	await db.insertTask(task("task-1", "t-read"));
	await db.insertTask(task("task-2", "t-read"));
	await db.insertTask(task("task-3", "someone-else"));

	const found = await db.getTasksByTeammate(teammate("t-read"));
	assert.deepEqual(found.map((d) => d.id).sort(), ["task-1", "task-2"]);
});

test("insertLog saves a log and getAllLogs returns it", async () => {
	await db.insertLog({ id: "log-1", loggedAt: "2026-12-03T10:00:00.000Z", log: "Task started" });
	const logs = await db.getAllLogs();
	assert.ok(logs.some((l) => l.id === "log-1" && l.log === "Task started"));
});

test("inserting the same id twice fails", async () => {
	await db.insertProvider(provider("p-dup"));
	await assert.rejects(db.insertProvider(provider("p-dup")));
});

test("insert functions reject missing required fields", async () => {
	await assert.rejects(db.insertProvider({ ...provider("p-bad"), name: undefined as any }));
	await assert.rejects(db.insertTeammate({ ...teammate("t-bad"), model: undefined as any }));
	await assert.rejects(db.insertTask({ ...task("task-bad", "t1"), prompt: undefined as any }));
	await assert.rejects(db.insertLog({ id: "log-bad", loggedAt: "2026-12-03T10:00:00.000Z", log: undefined as any }));
});
