export interface ApiResponse<T = any> {
    status: 'success' | 'error';
    action: string;
    timestamps: string;
    payload?: T;
    error?: string | { status_code: number; message: string };
    success?: boolean; 
    data?: T;
}


export interface MapSavePayload {
    map_name: string;
    pgm_data: string;
    yaml_data: string;
    robot_custom: string;
    editor_custom: any; 
}