export interface Provider {
    id: string;
    name: string;
    base_url: string;
    // ? should we make all optional items use `?` or `| null` ?
    enc_API_key?: string; // Optional, some local models don't require an API key
}

export interface Teammates {
    id: string;
    name: string;
    role: string; // Useful for AI prompt ("You are a reasearcher, help with the task...")
    provider_id: string;
    model: string;
}

export type TaskStatus = 'pending' | 'running' | 'completed' | 'error';

export interface Task {
    id: string;
    prompt: string;
    teammate_id: string;
    response: string | null;
    status: TaskStatus;
    created_at: Date;
    error_message: string | null;
    error?: string
    steps?: string
    model_calls?: number
    tokens?: string
    saved_script?: string,
    from_script_id?: string
}

export interface Log {
    id: string;
    loggedAt: string;
    log: string;
}