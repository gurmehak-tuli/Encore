import { getRxStorageDexie } from "rxdb/plugins/storage-dexie";
import { addRxPlugin, type DexieSettings, type RxCollection, type RxDatabase } from "rxdb/plugins/core";
import { RxDBDevModePlugin } from "rxdb/plugins/dev-mode";
import { wrappedValidateAjvStorage } from "rxdb/plugins/validate-ajv";
import { createRxDatabase } from "rxdb/plugins/core";
import type { Provider } from "../../../frontend/src/types.ts";
import type { Teammates } from "../../../frontend/src/types.ts";
import type { Task } from "../../../frontend/src/types.ts";
import type { Log } from "../../../frontend/src/types.ts";

export async function createDB(databaseName: string) {
	const storage = wrappedValidateAjvStorage({
		storage: getRxStorageDexie(),
	});

	addRxPlugin(RxDBDevModePlugin);

	const db = await createRxDatabase({
		name: databaseName,
		storage: storage,
		multiInstance: false,
	});

	await initDB(db);

	return db;
}

export async function initDB(db: RxDatabase) {
	await db.addCollections({
		// name of the collection
		model_providers: {
			// we use the JSON-schema standard
			schema: {
				version: 0,
				primaryKey: "id",
				type: "object",
				properties: {
					id: {
						type: "string",
						maxLength: 100, // <- the primary key must have maxLength
					},
					name: {
						type: "string",
					},
					base_url: {
						type: "string",
					},
					enc_API_key: {
						type: "string",
					},
				},
				required: ["id", "name", "base_url"],
			},
		},
		teammates: {
			schema: {
				version: 0,
				primaryKey: "id",
				type: "object",
				properties: {
					id: {
						type: "string",
						maxLength: 100,
					},
					name: {
						type: "string",
					},
					role: {
						type: "string",
					},
					provider_id: {
						type: "string",
					},
					model: {
						type: "string",
					},
				},
				required: ["id", "name", "role", "provider_id", "model"],
			},
		},
		tasks: {
			schema: {
				version: 0,
				primaryKey: "id",
				type: "object",
				properties: {
					id: {
						type: "string",
						maxLength: 100,
					},
					prompt: {
						type: "string",
					},
					teammateId: {
						type: "string",
					},
					response: {
						type: "string",
					},
					status: {
						type: "TaskStatus",
					},
					created_at: {
						type: "string",
						format: "date-time",
						final: true,
					},
					error_message: {
						type: "string",
					},
					steps: {
						type: "string",
					},
					model_calls: { type: "number" },
					tokens: {
						type: "number"
					},
					saved_script: { type: "string" },
					from_script_id: { type: "string" },
				},
				required: ["id", "prompt", "teammateId", "response", "status", "created_at"],
			},
		},
		logs: {
			schema: {
				version: 0,
				primaryKey: "id",
				type: "object",
				properties: {
					id: {
						type: 'string',
						maxLength: 100,
					},
					loggedAt: {
						type: 'string',
						format: "date-time",
						final: true,
					},
					log: {
						type: 'string'
					},
				},
				required: ['id', 'loggedAt', 'log']
			}
		}
	});
}

export async function insertProvider(db: RxDatabase, p: Provider) {
	if (p.id == null) {
		throw ("No providor ID given.");
	} else if (p.name == null) {
		throw ("No provider name given.");
	} else if (p.base_url == null) {
		throw ("No provider base_url given");
	}

	await db.model_providers.insert({
		id: p.id,
		name: p.name,
		base_url: p.base_url,
		enc_API_key: p.enc_API_key,
	});
}

export async function insertTeammate(db: RxDatabase, t: Teammates) {
	if (t.id == null) {
		throw ("No Teammate ID given.");
	} else if (t.name == null) {
		throw ("No Teammate name given.");
	} else if (t.role == null) {
		throw ("No Teammate role given");
	} else if (t.provider_id == null) {
		throw ("No Teammate Provider ID given");
	} else if (t.model == null) {
		throw ("No Teammate model given");
	}

	await db.teammates.insert({
		id: t.id,
		name: t.name,
		role: t.role,
		providerId: t.provider_id,
		model: t.model,
	});
}

export async function insertTask(db: RxDatabase, t: Task) {
	if (t.id == null) {
		throw ("No Task ID given.");
	} else if (t.prompt == null) {
		throw ("No Task prompt given.");
	} else if (t.teammate_id == null) {
		throw ("No Task Teammate ID given");
	} else if (t.status == null) {
		throw ("No Task status given");
	} else if (t.created_at == null) {
		throw ("No Task created_at time given");
	}

	await db.tasks.insert({
		id: t.id,
		prompt: t.prompt,
		teammateId: t.teammate_id,
		response: t.response,
		status: t.status,
		created_at: t.created_at,
		error_message: t.error_message,
		steps: t.steps,
		model_calls: t.model_calls,
		tokens: t.tokens,
		saved_script: t.saved_script,
		from_script_id: t.from_script_id,
	});
}

export async function insertLog(db: RxDatabase, l: Log) {
	if (l.id == null) {
		throw ("No Log ID given.");
	} else if (l.loggedAt == null) {
		throw ("No loggedAt time given.");
	} else if (l.log == null) {
		throw ("No Log message given");
	}

	await db.tasks.insert({
		id: l.id,
		loggedAt: l.loggedAt,
		log: l.log,
	});
}

// * rxdb syntax Resource: https://rxdb.info/rx-query.html
// * mango query standard: https://github.com/cloudant/mango
// export async function getAllModels() {
// 	return await myDatabase.model_providers.find({}).exec();
// }

// export async function getAllTeammates() {
// 	return await myDatabase.teammates.find({}).exec();
// }

// export async function getAllTasks() {
// 	return await myDatabase.tasks.find({}).exec();
// }

// For now just return every single log at once.
// TODO: support finding logs at specific time ranges
export async function getAllLogs(db: RxDatabase) {
	return await db.logs.find({}).exec();
}

export async function getTasksByTeammate(db: RxDatabase, t: Teammates) {
	if (t.id == null) {
		throw ("No Teammate ID given.");
	}

	return await db.tasks.find({
		selector: {
			teammateId: {
				$eq: t.id
			}
		}
	}).exec();
}

export async function deleteProvider(db: RxDatabase, p: Provider) {
	if (p.id == null) {
		throw ("No providor ID given.");
	}

	return await db.model_providers.findOne({
		selector: {
			teammateId: {
				$eq: p.id
			}
		}
	}).remove();
}

export async function updateTask(db: RxDatabase, t: Task) {
	if (t.id == null) {
		throw ("No Task ID given.");
	}

	const foundDocument = db.tasks.findOne({
		selector: {
			teammateId: {
				$eq: t.id
			}
		}
	});

	// HACK: Update entire document
	await foundDocument.patch({
		id: t.id,
		prompt: t.prompt,
		teammateId: t.teammate_id,
		response: t.response,
		status: t.status,
		created_at: t.created_at,
		error_message: t.error_message,
		steps: t.steps,
		model_calls: t.model_calls,
		tokens: t.tokens,
		saved_script: t.saved_script,
		from_script_id: t.from_script_id,
	})
}

export async function getProviderApiKey(db: RxDatabase, p: Provider) {
	if (p.id == null) {
		throw ("No providor ID given.");
	}

	const query = await db.model_providers.findOne({
		selector: {
			teammateId: {
				$eq: p.id
			}
		}
	}).exec();

	return query.get('enc_API_key');
}

