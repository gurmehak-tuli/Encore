export interface Provider {
    id: string;
    name: string;
    baseUrl: string;
    apiKeyEncrypted?: string; // Optional, some local models don't require an API key   
}

export interface Teammates {
    id: string;
    name: string;
    role: string; // Useful for AI prompt ("You are a reasearcher, help with the task...")
    providerId: string;
    model: string; 
}

export type TaskStatus = 'pending' | 'running' | 'completed' | 'error';

export interface Task {
    id: string;
    prompt: string;
    teammateId: string;
    response: string | null;
    status: TaskStatus;
}