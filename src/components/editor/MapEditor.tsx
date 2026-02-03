import React, { useState, useReducer, useCallback } from 'react';
import yaml from 'js-yaml';
import { v4 as uuidv4 } from 'uuid';
import Konva from 'konva';
import { MapCanvas } from './MapCanvas';
import { PropertiesPanel } from './PropertiesPanel';
import type { EditorState, MapMetadata, Waypoint, Path, Zone } from '../../types/map-editor.types';
import { pixelToWorld } from '../../utils/mapTransforms';
import { exportRobotConfig } from '../../shared/utils/exportUtils';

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
    historyIndex: -1
};

// Reducer
function editorReducer(state: EditorState, action: any): EditorState {
    switch (action.type) {
        case 'SET_MODE':
            const newState = { ...state, mode: action.payload };
            // If leaving draw-path, we might want to cleanup or just leave partial path
            return newState;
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
                annotations: action.payload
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
                // If we are in draw-path mode, adding a waypoint should also add it to the active path?
                // Logic handled in side-effect or complex reducer?
                // For now, simpler to handle in dispatch calls.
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
            // Payload: { pathId: string, waypointId: string }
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
                        // Also remove from any paths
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

export const MapEditor: React.FC = () => {
    const [state, dispatch] = useReducer(editorReducer, initialState);
    const [pgmUrl, setPgmUrl] = useState<string | null>(null);

    // File Handlers
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;


        let yamlFile: File | null = null;
        let pgmFile: File | null = null;
        let jsonFile: File | null = null;

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) {
                yamlFile = file;
            } else if (file.name.endsWith('.pgm')) {
                pgmFile = file;
            } else if (file.name.endsWith('.json')) {
                jsonFile = file;
            }
        }

        if (jsonFile) {
            const text = await jsonFile.text();
            try {
                const data = JSON.parse(text);
                // Validate basic structure?
                if (data.mapMetadata) {
                    dispatch({ type: 'LOAD_MAP', payload: data.mapMetadata });
                }
                // We need a LOAD_ANNOTATIONS action or separate actions
                // For now, let's assume we replace everything or handle it.
                // But reducer only has LOAD_MAP.
                // Let's implement a 'LOAD_STATE' action in reducer if we want full restore.
                // Or just iterate and dispatch ADDs.
                // Better: Add LOAD_ANNOTATIONS support to reducer.
                dispatch({ type: 'LOAD_ANNOTATIONS', payload: data });
            } catch (e) {
                console.error(e);
                alert("Failed to load JSON");
            }
        }

        if (yamlFile && pgmFile) {
            const yamlText = await yamlFile.text();
            try {
                const parsed: any = yaml.load(yamlText);
                const pgmBuffer = await pgmFile.arrayBuffer();
                const { width, height, dataUrl } = parsePGM(pgmBuffer);

                const metadata: MapMetadata = {
                    image: dataUrl,
                    resolution: parsed.resolution,
                    origin: parsed.origin,
                    occupied_thresh: parsed.occupied_thresh,
                    free_thresh: parsed.free_thresh,
                    negate: parsed.negate,
                    width: width,
                    height: height
                };

                setPgmUrl(dataUrl);
                dispatch({ type: 'LOAD_MAP', payload: metadata });

            } catch (err) {
                console.error("Error loading map:", err);
                alert("Failed to load map files.");
            }
        } else {
            alert("Please select both a .yaml and a .pgm file.");
        }
    };

    // Interaction State
    const [isDragging, setIsDragging] = useState(false);
    const [activeWaypointId, setActiveWaypointId] = useState<string | null>(null);

    // Canvas Interactions
    const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
        // Only handle specific modes
        if (state.mode === 'select' || state.mode === 'pan') {
            // If Stage click in select mode, deselect
            if (e.target === e.target.getStage()) {
                dispatch({ type: 'SELECT_ITEM', payload: { id: null, type: null } });
            }
            return;
        }

        const stage = e.target.getStage();
        if (!stage) return;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;
        const { width, height } = state.annotations.mapMetadata;
        // Basic bounds check
        if (state.annotations.mapMetadata.width > 0) {
            if (pointer.x < 0 || pointer.x > width || pointer.y < 0 || pointer.y > height) return;
        }

        const worldPos = pixelToWorld({ x: pointer.x, y: pointer.y }, state.annotations.mapMetadata);

        if (state.mode === 'add-waypoint') {
            // Create Waypoint immediately
            const newWaypoint: Waypoint = {
                id: uuidv4(),
                name: `Pt ${state.annotations.waypoints.length + 1}`,
                position: worldPos,
                orientation: 0, // Default 0
                type: 'standard'
            };

            dispatch({ type: 'ADD_WAYPOINT', payload: newWaypoint });
            setActiveWaypointId(newWaypoint.id);
            setIsDragging(true); // Start drag-to-rotate
        } else if (state.mode === 'draw-path') {
            // ... Path logic (click based, usually)
            // For path, we might want simple click. 
            // But if we want consistent API, we do on MouseDown.

            // Create Waypoint for path
            const newWaypoint: Waypoint = {
                id: uuidv4(),
                name: `Pt ${state.annotations.waypoints.length + 1}`,
                position: worldPos,
                orientation: 0,
                type: 'standard'
            };

            dispatch({ type: 'ADD_WAYPOINT', payload: newWaypoint });
            addToCurrentPath(newWaypoint.id);
        } else if (state.mode === 'draw-zone') {
            // Zone logic
            if (state.selectedId && state.selectedType === 'zone') {
                dispatch({
                    type: 'ADD_ZONE_POINT',
                    payload: { id: state.selectedId, point: worldPos }
                });
            } else {
                const newZone: Zone = {
                    id: uuidv4(),
                    name: `Zone ${state.annotations.zones.length + 1}`,
                    polygon: [worldPos],
                    type: 'forbidden',
                    properties: {}
                };
                dispatch({ type: 'ADD_ZONE', payload: newZone });
            }
        }
    };

    const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (!isDragging || !activeWaypointId || state.mode !== 'add-waypoint') return;

        const stage = e.target.getStage();
        if (!stage) return;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;

        // Calculate angle from waypoint pos to current mouse pos
        // We need the waypoint's pixel position.
        // Option A: Look it up from state.
        const wp = state.annotations.waypoints.find(w => w.id === activeWaypointId);
        if (!wp) return;

        // We need to convert WP world pos back to pixel to calculate angle in screen space?
        // Or convert pointer to world and calculate in world space.
        // Let's do world space for consistency with ROS coordinates.
        const worldPointer = pixelToWorld({ x: pointer.x, y: pointer.y }, state.annotations.mapMetadata);

        // ROS Theta: atan2(dy, dx)
        const dx = worldPointer.x - wp.position.x;
        const dy = worldPointer.y - wp.position.y;
        const theta = Math.atan2(dy, dx);

        dispatch({
            type: 'UPDATE_WAYPOINT',
            payload: {
                id: activeWaypointId,
                updates: { orientation: theta }
            }
        });
    };

    const handleMouseUp = (_e: Konva.KonvaEventObject<MouseEvent>) => {
        if (state.mode === 'add-waypoint' && isDragging) {
            setIsDragging(false);
            setActiveWaypointId(null);
            // Optionally switch to 'select' mode or stay in 'add-waypoint'?
            // Usually stay in add mode for multiple points, 
            // but for "Drag to rotate" it implies a deliberate action.
            // Let's stay in add mode.
        }
    };

    // Helper to manage Path state
    const addToCurrentPath = (waypointId: string) => {
        // Logic:
        // 1. If a path is selected, add to it?
        // 2. If no path selected, create new path?
        // User requirements: "Click to add waypoints to path in sequence".

        let targetPathId = state.selectedId;
        if (state.selectedType !== 'path') {
            const newPath: Path = {
                id: uuidv4(),
                name: `Path ${state.annotations.paths.length + 1}`,
                waypoints: [],
                type: 'patrol'
            };
            dispatch({ type: 'START_PATH', payload: newPath });
            targetPathId = newPath.id;
        }

        if (targetPathId) {
            dispatch({
                type: 'ADD_TO_PATH',
                payload: { pathId: targetPathId, waypointId }
            });
        }
    };

    const handleWaypointSelect = (id: string) => {
        if (state.mode === 'pan') return;

        if (state.mode === 'draw-path') {
            // Add existing waypoint to path
            addToCurrentPath(id);
            return;
        }

        dispatch({ type: 'SELECT_ITEM', payload: { id, type: 'waypoint' } });
    };

    const handlePathSelect = (id: string) => {
        if (state.mode === 'pan' || state.mode === 'add-waypoint') return;
        dispatch({ type: 'SELECT_ITEM', payload: { id, type: 'path' } });
    };

    const handleZoneSelect = (id: string) => {
        if (state.mode === 'pan' || state.mode.startsWith('add') || state.mode === 'draw-path') return;
        // Allow selecting zone while drawing zone? Maybe to switch zones.
        dispatch({ type: 'SELECT_ITEM', payload: { id, type: 'zone' } });
    };

    const handleZoneVertexDrag = (id: string, index: number, pxPos: { x: number, y: number }) => {
        const worldPos = pixelToWorld(pxPos, state.annotations.mapMetadata);
        dispatch({
            type: 'UPDATE_ZONE_VERTEX',
            payload: { id, index, point: worldPos }
        });
    };

    const handleWaypointDrag = (id: string, pxPos: { x: number, y: number }) => {
        const worldPos = pixelToWorld(pxPos, state.annotations.mapMetadata);
        dispatch({
            type: 'UPDATE_WAYPOINT',
            payload: {
                id,
                updates: { position: worldPos }
            }
        });
    };

    const handleSaveJSON = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state.annotations, null, 2));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "map_annotations.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    };

    const handleExportConfig = async () => {
        await exportRobotConfig(state);
    };

    const handleDelete = useCallback(() => {
        dispatch({ type: 'DELETE_SELECTED' });
    }, [dispatch]);

    return (
        <div className="h-screen w-full flex flex-col bg-gray-900 text-white overflow-hidden">
            {/* Header */}
            <header className="h-14 flex-none bg-gray-800 border-b border-gray-700 flex items-center px-4 gap-4 z-10">
                <h1 className="font-bold text-lg mr-2 whitespace-nowrap">Map Editor</h1>

                {/* File Controls */}
                <div className="flex items-center gap-2 border-r border-gray-600 pr-4">
                    <input
                        type="file"
                        multiple
                        accept=".yaml,.yml,.pgm,.json"
                        onChange={handleFileUpload}
                        className="text-xs text-gray-300 w-48 file:mr-2 file:py-0.5 file:px-2 file:rounded file:bg-gray-700 file:text-white"
                    />
                    <button onClick={handleSaveJSON} className="text-xs bg-green-700 hover:bg-green-600 px-2 py-1 rounded text-white" title="Save JSON">
                        💾 JSON
                    </button>
                    <button onClick={handleExportConfig} className="text-xs bg-purple-700 hover:bg-purple-600 px-2 py-1 rounded text-white" title="Export Config">
                        📂 Export
                    </button>
                </div>

                {/* Toolbar */}
                <div className="flex-1 flex gap-1 overflow-x-auto">
                    {[
                        { id: 'pan', label: '✋ Pan', mode: 'pan' },
                        { id: 'select', label: '🖱️ Select', mode: 'select' },
                        { id: 'point', label: '📍 Point', mode: 'add-waypoint' },
                        { id: 'path', label: '〰️ Path', mode: 'draw-path' },
                        { id: 'zone', label: '⬠ Zone', mode: 'draw-zone' },
                    ].map((tool) => (
                        <button
                            key={tool.id}
                            onClick={() => dispatch({ type: 'SET_MODE', payload: tool.mode })}
                            className={`px-3 py-1 rounded text-sm flex items-center gap-1 whitespace-nowrap transition-colors ${state.mode === tool.mode
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                                }`}
                        >
                            {tool.label}
                        </button>
                    ))}
                </div>

                {/* Actions */}
                <div className="flex-none">
                    <button
                        onClick={handleDelete}
                        disabled={!state.selectedId}
                        className="px-4 py-1.5 rounded text-sm bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Delete
                    </button>
                </div>
            </header>

            {/* Main Content Area */}
            <main
                className="flex-1 flex flex-row overflow-hidden relative"
                style={{ display: 'flex', flexDirection: 'row' }} // Force flex layout
            >

                {/* Left: Map Canvas (Flexible Width) */}
                <div className="flex-1 relative bg-black min-w-0">
                    <MapCanvas
                        image={pgmUrl}
                        metadata={state.annotations.mapMetadata.width > 0 ? state.annotations.mapMetadata : null}
                        mode={state.mode}
                        waypoints={state.annotations.waypoints}
                        paths={state.annotations.paths}
                        zones={state.annotations.zones}
                        selectedId={state.selectedId}
                        onWaypointSelect={handleWaypointSelect}
                        onWaypointDrag={handleWaypointDrag}
                        onPathSelect={handlePathSelect}
                        onZoneSelect={handleZoneSelect}
                        onZoneVertexDrag={handleZoneVertexDrag}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                    />
                </div>

                {/* Right: Properties Panel (Fixed Width) */}
                <aside
                    className="w-80 flex-none bg-gray-800 border-l border-gray-700 overflow-y-auto flex flex-col z-20 shadow-xl"
                    style={{ width: '20rem', flex: 'none' }} // Force fixed width
                >
                    {state.selectedId && state.selectedType ? (
                        <PropertiesPanel
                            selectedId={state.selectedId}
                            selectedType={state.selectedType}
                            annotations={state.annotations}
                            onUpdate={(id: string, updates: any) => {
                                if (state.selectedType === 'waypoint') {
                                    dispatch({ type: 'UPDATE_WAYPOINT', payload: { id, updates } });
                                } else if (state.selectedType === 'path') {
                                    dispatch({ type: 'UPDATE_PATH', payload: { id, updates } });
                                } else if (state.selectedType === 'zone') {
                                    dispatch({ type: 'UPDATE_ZONE', payload: { id, updates } });
                                }
                            }}
                            onDelete={handleDelete}
                        />
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-gray-500 p-8 text-center select-none">
                            <span className="text-4xl mb-4 opacity-50">👆</span>
                            <p className="font-medium mb-2">No Selection</p>
                            <p className="text-sm opacity-70">
                                Select an item on the map to view properties.
                            </p>
                        </div>
                    )}
                </aside>

            </main>
        </div>
    );
};

// ==========================================
// PGM Parser Utility
// ==========================================
function parsePGM(buffer: ArrayBuffer) {
    const view = new DataView(buffer);
    let offset = 0;

    function readWord(): string {
        let word = '';
        let charCode = 0;

        while (offset < view.byteLength) {
            charCode = view.getUint8(offset);
            if (charCode > 32) break;
            offset++;
        }

        while (offset < view.byteLength) {
            charCode = view.getUint8(offset);
            if (charCode <= 32) break;
            word += String.fromCharCode(charCode);
            offset++;
        }

        return word;
    }

    let magic = readWord();
    if (magic !== 'P5') {
        throw new Error('Unsupported PGM format ' + magic + '. Only P5 (binary) is supported.');
    }

    let widthStr = readWord();
    while (widthStr.startsWith('#')) {
        while (offset < view.byteLength && view.getUint8(offset) !== 10) offset++;
        widthStr = readWord();
    }
    const width = parseInt(widthStr);
    const height = parseInt(readWord());
    parseInt(readWord());

    if (offset < view.byteLength && view.getUint8(offset) <= 32) {
        offset++;
    }

    const pixelCount = width * height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("No context");

    const imgData = ctx.createImageData(width, height);

    for (let i = 0; i < pixelCount; i++) {
        if (offset >= view.byteLength) break;

        const val = view.getUint8(offset++);

        const outputIndex = i * 4;

        imgData.data[outputIndex] = val;     // R
        imgData.data[outputIndex + 1] = val;   // G
        imgData.data[outputIndex + 2] = val;   // B
        imgData.data[outputIndex + 3] = 255;   // Alpha
    }

    ctx.putImageData(imgData, 0, 0);
    return { width, height, dataUrl: canvas.toDataURL() };
}
