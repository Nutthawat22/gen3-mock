import React, { createContext, useContext, useReducer, type ReactNode } from 'react';
import type { EditorState, Waypoint, Path, Zone } from '../types/map-editor.types';

// Initial State
const initialState: EditorState = {
    mode: 'pan',
    selectedId: null,
    selectedType: null,
    annotations: {
        mapId: '',
        mapMetadata: {
            image: '',
            resolution: 0.05,
            origin: [0, 0, 0],
            occupied_thresh: 0.65,
            free_thresh: 0.25,
            negate: 0,
            width: 0,
            height: 0
        },
        waypoints: [],
        paths: [],
        zones: [],
        version: '1.0',
        lastModified: new Date().toISOString()
    },
    history: [],
    historyIndex: -1,
    brushSize: 5,
    brushValue: 0
};

type Action =
    | { type: 'SET_MODE'; payload: EditorState['mode'] }
    | { type: 'SET_BRUSH_SIZE'; payload: number }
    | { type: 'SET_BRUSH_VALUE'; payload: number }
    | { type: 'UPDATE_MAP_IMAGE'; payload: string }
    | { type: 'SELECT_ITEM'; payload: { id: string | null; type: 'waypoint' | 'path' | 'zone' | null } }
    | { type: 'LOAD_MAP'; payload: any }
    | { type: 'LOAD_ANNOTATIONS'; payload: any }
    | { type: 'ADD_WAYPOINT'; payload: Waypoint }
    | { type: 'UPDATE_WAYPOINT'; payload: { id: string; updates: Partial<Waypoint> } }
    | { type: 'START_PATH'; payload: Path }
    | { type: 'ADD_TO_PATH'; payload: { pathId: string; waypointId: string } }
    | { type: 'UPDATE_PATH'; payload: { id: string; updates: Partial<Path> } }
    | { type: 'ADD_ZONE'; payload: Zone }
    | { type: 'UPDATE_ZONE'; payload: { id: string; updates: Partial<Zone> } }
    | { type: 'ADD_ZONE_POINT'; payload: { id: string; point: { x: number; y: number } } }
    | { type: 'UPDATE_ZONE_VERTEX'; payload: { id: string; index: number; point: { x: number; y: number } } }
    | { type: 'UPDATE_PATH_CONTROL'; payload: { pathId: string; segmentIndex: number; controlIndex: 0 | 1; point: { x: number; y: number } } }
    | { type: 'DELETE_SELECTED' };


function editorReducer(state: EditorState, action: Action): EditorState {
    switch (action.type) {
        case 'SET_MODE':
            return { ...state, mode: action.payload };
        case 'SET_BRUSH_SIZE':
            return { ...state, brushSize: action.payload };
        case 'SET_BRUSH_VALUE':
            return { ...state, brushValue: action.payload };
        case 'UPDATE_MAP_IMAGE':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    mapMetadata: {
                        ...state.annotations.mapMetadata,
                        image: action.payload
                    }
                }
            };
        case 'SELECT_ITEM':
            return {
                ...state,
                selectedId: action.payload.id,
                selectedType: action.payload.type
            };
        case 'LOAD_MAP':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    mapMetadata: action.payload
                }
            };
        case 'LOAD_ANNOTATIONS':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    ...action.payload
                }
            };
        case 'ADD_WAYPOINT':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    waypoints: [...state.annotations.waypoints, action.payload]
                },
                selectedId: action.payload.id,
                selectedType: 'waypoint',
            };
        case 'UPDATE_WAYPOINT':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    waypoints: state.annotations.waypoints.map(wp =>
                        wp.id === action.payload.id ? { ...wp, ...action.payload.updates } : wp
                    )
                }
            };
        case 'START_PATH':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    paths: [...state.annotations.paths, action.payload]
                },
                selectedId: action.payload.id,
                selectedType: 'path'
            };
        case 'ADD_TO_PATH':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    paths: state.annotations.paths.map(p =>
                        p.id === action.payload.pathId
                            ? { ...p, waypoints: [...p.waypoints, action.payload.waypointId] }
                            : p
                    )
                }
            };
        case 'UPDATE_PATH':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    paths: state.annotations.paths.map(p =>
                        p.id === action.payload.id ? { ...p, ...action.payload.updates } : p
                    )
                }
            };
        case 'UPDATE_PATH_CONTROL':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    paths: state.annotations.paths.map(p => {
                        if (p.id !== action.payload.pathId) return p;

                        const newControls = { ...(p.controls || {}) };
                        const segmentControls = newControls[action.payload.segmentIndex]
                            ? [...newControls[action.payload.segmentIndex]] as [{ x: number, y: number }, { x: number, y: number }]
                            : [
                                { x: 0, y: 0 }, // Should rely on initialization logic in UI if missing, but fallback here
                                { x: 0, y: 0 }
                            ] as [{ x: number, y: number }, { x: number, y: number }];

                        segmentControls[action.payload.controlIndex] = action.payload.point;
                        newControls[action.payload.segmentIndex] = segmentControls;

                        return { ...p, controls: newControls };
                    })
                }
            };
        case 'ADD_ZONE':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    zones: [...state.annotations.zones, action.payload]
                },
                selectedId: action.payload.id,
                selectedType: 'zone'
            };
        case 'UPDATE_ZONE':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    zones: state.annotations.zones.map(z =>
                        z.id === action.payload.id ? { ...z, ...action.payload.updates } : z
                    )
                }
            };
        case 'ADD_ZONE_POINT':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    zones: state.annotations.zones.map(z =>
                        z.id === action.payload.id
                            ? { ...z, polygon: [...z.polygon, action.payload.point] }
                            : z
                    )
                }
            };
        case 'UPDATE_ZONE_VERTEX':
            return {
                ...state,
                annotations: {
                    ...state.annotations,
                    zones: state.annotations.zones.map(z => {
                        if (z.id !== action.payload.id) return z;
                        const newPoly = [...z.polygon];
                        newPoly[action.payload.index] = action.payload.point;
                        return { ...z, polygon: newPoly };
                    })
                }
            };
        case 'DELETE_SELECTED':
            if (!state.selectedId) return state;
            if (state.selectedType === 'waypoint') {
                return {
                    ...state,
                    selectedId: null,
                    selectedType: null,
                    annotations: {
                        ...state.annotations,
                        waypoints: state.annotations.waypoints.filter(w => w.id !== state.selectedId),
                        paths: state.annotations.paths.map(p => ({
                            ...p,
                            waypoints: p.waypoints.filter(id => id !== state.selectedId)
                        }))
                    }
                };
            } else if (state.selectedType === 'path') {
                return {
                    ...state,
                    selectedId: null,
                    selectedType: null,
                    annotations: {
                        ...state.annotations,
                        paths: state.annotations.paths.filter(p => p.id !== state.selectedId)
                    }
                };
            } else if (state.selectedType === 'zone') {
                return {
                    ...state,
                    selectedId: null,
                    selectedType: null,
                    annotations: {
                        ...state.annotations,
                        zones: state.annotations.zones.filter(z => z.id !== state.selectedId)
                    }
                };
            }
            return state;
        default:
            return state;
    }
}

interface MapEditorContextProps {
    state: EditorState;
    dispatch: React.Dispatch<Action>;
}

const MapEditorContext = createContext<MapEditorContextProps | undefined>(undefined);

export const MapEditorProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [state, dispatch] = useReducer(editorReducer, initialState);

    return (
        <MapEditorContext.Provider value={{ state, dispatch }}>
            {children}
        </MapEditorContext.Provider>
    );
};

export const useMapEditorState = () => {
    const context = useContext(MapEditorContext);
    if (!context) {
        throw new Error('useMapEditorState must be used within a MapEditorProvider');
    }
    return context;
};
