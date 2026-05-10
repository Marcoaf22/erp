export interface LoginResponse {
    accessToken: string;
    user: {
        id: string;
        email: string;
        name: string | null;
        role: { id: string; name: string };
        tenant: { id: string; name: string };
    };
}

export interface User {
    id: string;
    email: string;
    name: string | null;
    role: { id: string; name: string };
    tenant: { id: string; name: string };
}
