//File contains functions for creating and managing teammates and providers.
// It is not fully implemented yet, as the database is still being set up.

// import { useSyncExternalStore } from "react";
import type { Teammates, Provider } from "./types";

// --------provider management functions--------
export interface ProviderInput {
    name: string;
    baseUrl: string;
    apiKey: string;
}

export type ProviderError = Partial<Record<keyof ProviderInput, string>>;

export function validateProvider(input: ProviderInput): ProviderError {
    const errors: ProviderError = {};
    if (!input.name.trim()) 
        {
            errors.name = "Enter a provider name.";
        }
    const url = input.baseUrl.trim();
    if (!url) 
        {
        errors.baseUrl = "Enter a base URL.";
    } 
    else {
        try {
            const parsedUrl = new URL(url);
            if(parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") 
                {
                    errors.baseUrl = "Base URL must start with http:// or https://.";
            }
    } catch {
        errors.baseUrl = "Enter a valid URL, like https://api.example.com/v1.";
    }
}
return errors;
}

export async function createProvider(
    name: string,
    baseUrl: string,
    apiKey: string
): Promise<Provider> {
    const errors = validateProvider({ name, baseUrl, apiKey });
    if (Object.keys(errors).length > 0) {
        throw new Error("Invalid provider input: " + JSON.stringify(errors));
    }
    
    const provider: Provider = {
        id: crypto.randomUUID(),
        name : name.trim(),
        base_url : baseUrl.trim(),
        //Placeholder for apiKey, key should be handed to the electron main process
        enc_API_key : apiKey.trim() || undefined,
    }
    // Here we would add the provider to the database
    return provider;
}


// --------teammate management functions--------
export interface TeammateInput {
    name: string;
    role: string;
    provider_id: string;
    model: string;
}

export type TeammateError = Partial<Record<keyof TeammateInput, string>>;

export function validateTeammate(input: TeammateInput): TeammateError {
    const errors: TeammateError = {};
    if(!input.name.trim()) {
        errors.name = "Enter a teammate name.";
    }
    if(!input.role.trim()) {
        errors.role = "Enter a  role.";
    }
    if(!input.provider_id.trim()) {
        errors.provider_id = "Select a provider.";
    }
    if(!input.model.trim()) {
        errors.model = "Enter a model name.";
    }
    return errors;
}

export async function createTeammate(
    name: string,
    role: string,
    provider_id: string,
    model: string
): Promise<Teammates> {
    const errors = validateTeammate({ name, role, provider_id: provider_id, model });
    if (Object.keys(errors).length > 0) {
        throw new Error("Invalid teammate input: " + JSON.stringify(errors));
    }

    const teammate: Teammates = {
        id: crypto.randomUUID(),
        name: name.trim(),
        role: role.trim(),
        provider_id: provider_id.trim(),
        model: model.trim(),
    }
    // Here we would add the teammate to the database
    return teammate;
}