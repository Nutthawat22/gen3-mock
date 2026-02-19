import type { ApiResponse } from './model/CommonInterfaces';
import { AppConfig } from '../config';

const API_Base_URL = AppConfig.API_BASE_URL;

class ApiClient {
    private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
        const url = `${API_Base_URL}${endpoint}`;
        
        try {
            const response = await fetch(url, options);
            const text = await response.text();

            if (!response.ok) {
                console.error(`API Error ${response.status} (${url}):`, text);
                throw new Error(`HTTP ${response.status}: ${text || 'Unknown Error'}`);
            }

            let data: ApiResponse<T>;
            try {
                data = JSON.parse(text);
            } catch (e) {
                console.error(`API Parse Error (${url}):`, text);
                throw new Error(`Invalid JSON Response: ${text.substring(0, 100)}...`);
            }

            const isSuccess = (data.status === 'success') || ((data as any).success === true);

            if (!isSuccess) {
                let errorMsg = `Backend reported failure: status=${data.status}`;
                if (data.error) {
                    if (typeof data.error === 'string') {
                         errorMsg = data.error;
                    } else if (typeof data.error === 'object' && data.error.message) {
                        errorMsg = `${data.error.message} (Code: ${data.error.status_code})`;
                    }
                }
                throw new Error(errorMsg);
            }
            return (data.payload || data.data || data) as T;

        } catch (error) {
            console.error(`Request failed (${url}):`, error);
            throw error;
        }
    }

    public async get<T>(endpoint: string): Promise<T> {
        return this.request<T>(endpoint, { method: 'GET' });
    }

    public async post<T>(endpoint: string, body?: any): Promise<T> {
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        return this.request<T>(endpoint, {
            method: 'POST',
            headers,
            body: body ? JSON.stringify(body) : undefined
        });
    }

    public async put<T>(endpoint: string, body?: any): Promise<T> {
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        return this.request<T>(endpoint, {
            method: 'PUT',
            headers,
            body: body ? JSON.stringify(body) : undefined
        });
    }
}

export const apiClient = new ApiClient();
