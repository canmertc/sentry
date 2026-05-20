export interface RouteChangeContextData {
    previousRoute?: {
        [key: string]: unknown;
        name: string;
    } | null;
    route: {
        [key: string]: unknown;
        name: string;
        hasBeenSeen: boolean;
    };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BeforeNavigate = (context: any) => any;
