//File contains functions for creating and managing teammates and providers.
// It is not fully implemented yet, as the database is still being set up.

import { useSyncExternalStore } from "react";
import type { Teammate, Provider } from "./types";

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
        baseUrl : baseUrl.trim(),
        //Placeholder for apiKey, key should be handed to the electron main process
        apiKey : apiKey.trim() || undefined,
    }
    // Here we would add the provider to the database
    return provider;
}


// --------teammate management functions--------
export interface TeammateInput {
    name: string;
    role: string;
    providerId: string;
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
    if(!input.providerId.trim()) {
        errors.providerId = "Select a provider.";
    }
    if(!input.model.trim()) {
        errors.model = "Enter a model name.";
    }
    return errors;
}

export async function createTeammate(
    name: string,
    role: string,
    providerId: string,
    model: string
): Promise<Teammate> {
    const errors = validateTeammate({ name, role, providerId, model });
    if (Object.keys(errors).length > 0) {
        throw new Error("Invalid teammate input: " + JSON.stringify(errors));
    }

    const teammate: Teammate = {
        id: crypto.randomUUID(),
        name: name.trim(),
        role: role.trim(),
        providerId: providerId.trim(),
        model: model.trim(),
    }
    // Here we would add the teammate to the database
    return teammate;
}