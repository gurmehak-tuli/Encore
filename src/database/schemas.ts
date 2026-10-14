import {getRxStorageDexie} from "rxdb/plugins/storage-dexie";
import {addRxPlugin} from "rxdb/plugins/core";
import {RxDBDevModePlugin} from "rxdb/plugins/dev-mode";
import {wrappedValidateAjvStorage} from "rxdb/plugins/validate-ajv";
import {createRxDatabase} from "rxdb/plugins/core";
import {throwError} from "rxjs";
import { v4 as uuid } from "uuid";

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
			required: ["id", "name", "base_url", "enc_API_key"],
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
				provider_id: {
					type: "string",
				},
				model: {
					type: "string",
				},
			},
			required: ["id", "provider_id", "model"],
		},
	},
});

// TODO: split into function for every database
export async function insertRecord(name: string, base_url: string, enc_API_key: string) {
	// TODO: Check duplicates (unlikely but should still check)
	let primaryKey = uuid();

	await myDatabase.model_providers.insert({
		id: primaryKey,
		name: name,
		base_url: base_url,
		enc_API_key: enc_API_key,
	});
}

// TODO: make this use actual queries
export async function getAllModels() {
	return await myDatabase.model_providers
		.find({
			selector: {
				done: {
					$eq: false,
				},
			},
		})
		.exec();
}

// TODO: make this use actual queries
export async function getAllTeammates() {
	return await myDatabase.teammates
		.find({
			selector: {
				done: {
					$eq: false,
				},
			},
		})
		.exec();
}

export async function updateDocument(_searchBy: string, payload:any) {
	// TODO: Search with the getfunctions
	// !! HACK: Duplicate code to get rid of the error, properly type the get functions.
	const foundDocuments = await myDatabase.model_providers
		.find({
			selector: {
				done: {
					$eq: false,
				},
			},
		})
		.exec();

	const firstDocument = foundDocuments[0];

	await firstDocument.patch({
		payload,
	});
}