import {getRxStorageDexie} from "rxdb/plugins/storage-dexie";
import {addRxPlugin} from "rxdb/plugins/core";
import {RxDBDevModePlugin} from "rxdb/plugins/dev-mode";
import {wrappedValidateAjvStorage} from "rxdb/plugins/validate-ajv";
import {createRxDatabase} from "rxdb/plugins/core";
import type { Provider } from "../../../frontend/src/types.ts";
import type { Teammates } from "../../../frontend/src/types.ts";
import type { Task } from "../../../frontend/src/types.ts";
import type { Log } from "../../../frontend/src/types.ts";

const storage = wrappedValidateAjvStorage({
	storage: getRxStorageDexie(),
});

addRxPlugin(RxDBDevModePlugin);

const myDatabase = await createRxDatabase({
	name: "mydatabase",
	storage: storage,
});

await myDatabase.addCollections({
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

export async function insertProvider(p:Provider) {
	await myDatabase.model_providers.insert({
		id: p.id,
		name: p.name,
		base_url: p.base_url,
		enc_API_key: p.enc_API_key,
	});
}

export async function insertTeammate(t: Teammates) {
	await myDatabase.teammates.insert({
		id: t.id,
		name: t.name,
		role: t.role,
		providerId: t.provider_id,
		model: t.model,
	});
}

export async function insertTask(t: Task) {
	await myDatabase.tasks.insert({
		id: t.id,
		prompt: t.prompt,
		teammateId: t.teammate_id,
		response: t.response,
		status: t.status,
		created_at: t.created_at,
		error_message: t.error_message,
	});
}

export async function insertLog(l: Log) {
	await myDatabase.tasks.insert({
		id: l.id,
		loggedAt: l.loggedAt,
		log: l.log,
	});
}

// TODO: make versions of these that look for specific parameters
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
export async function getAllLogs() {
	return await myDatabase.logs.find({}).exec();
}

export async function getTasksByTeammate(t:Teammates) {
	return await myDatabase.tasks.find({
		selector: {
			teammateId: {
				$eq: t.id
			}
		}
	}).exec();
}

export async function deleteProvider(p:Provider) {
	return await myDatabase.model_providers.findOne({
		selector: {
			teammateId: {
				$eq: p.id
			}
		}
	}).remove();
}

export async function updateTask(t: Task) {
	const foundDocument = myDatabase.tasks.findOne({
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
	})
}

export async function getProviderApiKey(p:Provider) {
	const query = await myDatabase.model_providers.findOne({
		selector: {
			teammateId: {
				$eq: p.id
			}
		}
	}).exec();

	return query.get('enc_API_key');
}

// TODO: get clarification on 'watch' function implementation