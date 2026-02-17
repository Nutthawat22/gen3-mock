export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string;
}

export interface MapSavePayload {
    map_name: string;
    pgm_data: string;
    yaml_data: string;
    robot_custom: string;
    editor_custom: any; 
}
