import React, { useState, useCallback } from 'react';
import yaml from 'js-yaml';
import { MapService } from '../../api/service/MapService';
import { v4 as uuidv4 } from 'uuid';
import Konva from 'konva';
import { MapCanvas } from './MapCanvas';
import { ElementsList } from './ElementsList';
import { PropertiesPanel } from './PropertiesPanel';
import { useMapEditorState } from '../../contexts/MapEditorContext';
import type { MapMetadata, Waypoint, Path, Zone } from '../../types/map-editor.types';
import { pixelToWorld } from '../../utils/mapTransforms';
// import { saveMapToDisk } from '../../shared/utils/exportUtils';


import { useMapEditor } from '../../hooks/useMapEditor';
import { useMapManager } from '../../hooks/useMapManager';
import { parsePGM } from '../../utils/mapParsers';

export const MapEditor: React.FC = () => {
    const { state, dispatch } = useMapEditorState();
    const rosBridgeUrl = `ws://${window.location.hostname}:9090`; // MapEditor usually uses 9090 for standard bridge? Or 3000? 
    // NavCommandsPage uses 3000 (BFF?). MapEditor used 9090 in the file I read.
    // If they are moving to a docker setup with backend, maybe they want 3000?
    // The user said "backend server in another container".
    // I shall stick to keeping existing ports but making hostname dynamic.

    // Get listMaps from useMapManager
    // Get useMapManager (we might still need it for other things, or removing if unused)
    const { } = useMapManager({ rosbridgeUrl: rosBridgeUrl });
    // Get loadMap from useMapEditor
    const { loadMap } = useMapEditor(rosBridgeUrl);

    const [availableMaps, setAvailableMaps] = useState<string[]>([]);
    const [selectedMap, setSelectedMap] = useState<string>('');
    const [mapName, setMapName] = useState<string>('');

    // ... (handleFileUpload) ...

    const processMapLoad = (dataUrl: string, metadata: any) => {
        dispatch({
            type: 'LOAD_MAP',
            payload: {
                image: dataUrl,
                resolution: metadata.resolution,
                origin: metadata.origin,
                width: metadata.width,
                height: metadata.height,
                occupied_thresh: metadata.occupied_thresh,
                free_thresh: metadata.free_thresh,
                negate: metadata.negate
            }
        });
    };

    const handleLoadFromServer = async () => {
        if (!selectedMap) return;

        const result = await loadMap(selectedMap);
        if (result && result.dataUrl) {
            processMapLoad(result.dataUrl, result.metadata);
            if (result.annotations) {
                dispatch({ type: 'LOAD_ANNOTATIONS', payload: result.annotations });
            }
        } else {
            alert('Failed to load map from server.');
        }
    };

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
                if (data.mapMetadata) {
                    dispatch({ type: 'LOAD_MAP', payload: data.mapMetadata });
                }
                dispatch({ type: 'LOAD_ANNOTATIONS', payload: data });
            } catch (e) {
                console.error(e);
                alert("Failed to load JSON");
            }
        }

        // Unified Site Config Loader (YAML)
        if (yamlFile && !pgmFile && !jsonFile) {
            const text = await yamlFile.text();
            try {
                const data: any = yaml.load(text);

                // Check if it's our unified format
                if (data.waypoints && data.patrol_routes) {
                    // 1. Parse Waypoints & Create ID Mapping
                    const newWaypoints: Waypoint[] = [];
                    const indexToIdMap: string[] = []; // Index -> New UUID

                    if (Array.isArray(data.waypoints)) {
                        data.waypoints.forEach((wpData: any) => {
                            const newId = uuidv4();
                            indexToIdMap.push(newId);
                            newWaypoints.push({
                                id: newId,
                                name: wpData.name || 'Untitled',
                                type: wpData.type || 'standard',
                                position: {
                                    x: wpData.pose?.x || 0,
                                    y: wpData.pose?.y || 0
                                },
                                orientation: wpData.pose?.theta || 0
                            });
                        });
                    }

                    // 2. Parse Zones
                    const newZones: Zone[] = [];
                    if (data.keepout_zones && Array.isArray(data.keepout_zones)) {
                        data.keepout_zones.forEach((zoneData: any) => {
                            newZones.push({
                                id: uuidv4(),
                                name: zoneData.name || 'Zone',
                                type: zoneData.type || 'forbidden',
                                polygon: zoneData.points?.map((p: number[]) => ({ x: p[0], y: p[1] })) || [],
                                properties: {}
                            });
                        });
                    }

                    // 3. Parse Paths & Resolve Indices
                    const newPaths: Path[] = [];
                    if (data.patrol_routes && Array.isArray(data.patrol_routes)) {
                        data.patrol_routes.forEach((routeData: any) => {
                            // Map indices [0, 2] -> [UUID_0, UUID_2]
                            const resolvedWaypoints = (routeData.waypoints || [])
                                .map((index: number) => indexToIdMap[index])
                                .filter((id: string) => !!id); // Filter out undefined if bad index

                            newPaths.push({
                                id: uuidv4(),
                                name: routeData.name || 'Route',
                                type: routeData.type || 'patrol',
                                waypoints: resolvedWaypoints
                            });
                        });
                    }

                    // 4. Dispatch Load
                    // We construct a partial object matching MapAnnotations structure
                    // The reducer should handle merging or replacing
                    const annotationsPayload = {
                        waypoints: newWaypoints,
                        zones: newZones,
                        paths: newPaths,
                        // Preserve existing map metadata if strictly loading config
                        // or provide empty if we want to be safe (reducer likely keeps existing if undefined)
                        mapMetadata: state.annotations.mapMetadata
                    };

                    dispatch({ type: 'LOAD_ANNOTATIONS', payload: annotationsPayload });
                    return; // Done
                }
            } catch (e) {
                console.warn("YAML was not a site config, processing as map config if PGM present...");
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

                processMapLoad(dataUrl, metadata);

            } catch (err) {
                console.error("Error loading map:", err);
                alert("Failed to load map files.");
            }
        } else {
            // Updated validation logic
            if (!jsonFile && !(yamlFile && !pgmFile)) {
                // If it wasn't a standalone YAML config and wasn't a JSON...
                // And we didn't have the pair (checked above), then alert.
                alert("Please select a valid file set:\n- Map: .yaml + .pgm\n- Config: .yaml (Unified) or .json");
            }
        }
    };

    const [isDragging, setIsDragging] = useState(false);
    const [activeWaypointId, setActiveWaypointId] = useState<string | null>(null);
    const [showControls, setShowControls] = useState(false);

    const handleControlPointDrag = (pathId: string, segmentIndex: number, controlIndex: 0 | 1, point: { x: number, y: number }) => {
        dispatch({
            type: 'UPDATE_PATH_CONTROL',
            payload: { pathId, segmentIndex, controlIndex, point }
        });
    };

    const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (state.mode === 'select' || state.mode === 'pan') {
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
        if (state.annotations.mapMetadata.width > 0) {
            if (pointer.x < 0 || pointer.x > width || pointer.y < 0 || pointer.y > height) return;
        }

        const worldPos = pixelToWorld({ x: pointer.x, y: pointer.y }, state.annotations.mapMetadata);

        if (state.mode === 'add-waypoint') {
            const newWaypoint: Waypoint = {
                id: uuidv4(),
                name: `Pt ${state.annotations.waypoints.length + 1}`,
                position: worldPos,
                orientation: 0,
                type: 'standard'
            };

            dispatch({ type: 'ADD_WAYPOINT', payload: newWaypoint });
            setActiveWaypointId(newWaypoint.id);
            setIsDragging(true);
        } else if (state.mode === 'draw-zone') {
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
        const wp = state.annotations.waypoints.find(w => w.id === activeWaypointId);
        if (!wp) return;
        const worldPointer = pixelToWorld({ x: pointer.x, y: pointer.y }, state.annotations.mapMetadata);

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
        }
    };

    const addToCurrentPath = (waypointId: string) => {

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
                    <button
                        onClick={async () => {
                            try {
                                const maps = await MapService.getMapList();
                                setAvailableMaps(maps);
                                if (maps.length > 0) setSelectedMap(maps[0]);
                            } catch (e) {
                                console.error("Failed to list maps via MapService:", e);
                                alert("Failed to fetch map list from server.");
                            }
                        }}
                        className="text-xs bg-cyan-700 hover:bg-cyan-600 px-2 py-1 rounded text-white flex items-center gap-1"
                        title="Scan Server Maps (API)"
                    >
                        🔄 Get Map List
                    </button>

                    {availableMaps.length > 0 && (
                        <div className="flex items-center gap-1">
                            <select
                                value={selectedMap}
                                onChange={(e) => setSelectedMap(e.target.value)}
                                className="text-xs bg-gray-700 text-white rounded border border-gray-600 px-1 py-1 w-32"
                            >
                                {availableMaps.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                            <button
                                onClick={handleLoadFromServer}
                                className="text-xs bg-green-700 hover:bg-green-600 px-2 py-1 rounded text-white"
                            >
                                Load
                            </button>
                        </div>
                    )}

                    <div className="w-px h-6 bg-gray-600 mx-1"></div>

                    {/* Unified Save Controls */}
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            placeholder="Map Name"
                            value={mapName}
                            onChange={(e) => setMapName(e.target.value)}
                            className="text-xs bg-gray-700 text-white rounded border border-gray-600 px-2 py-1 w-32"
                        />
                        <button
                            onClick={async () => {
                                if (!mapName) {
                                    alert("Please enter a map name.");
                                    return;
                                }
                                try {
                                    const { generateMapData } = await import('../../shared/utils/exportUtils');
                                    const mapData = await generateMapData(state, mapName);

                                    if (mapData.pgm) {
                                        await MapService.saveMap(
                                            mapData.mapName,
                                            mapData.yaml,
                                            mapData.pgm,
                                            mapData.json
                                        );
                                        alert("Map saved to server successfully!");
                                    } else {
                                        alert("Error generating map data (PGM missing).");
                                    }
                                } catch (e) {
                                    console.error("Failed to save map:", e);
                                    alert("Failed to save map to server.");
                                }
                            }}
                            className="text-xs bg-indigo-600 hover:bg-indigo-500 px-3 py-1 rounded text-white font-medium flex items-center gap-1"
                            title="Save Map & Config"
                        >
                            💾 Save Map
                        </button>
                    </div>

                    <div className="w-px h-6 bg-gray-600 mx-1"></div>

                    {/* Legacy File Input (Hidden or Small) */}
                    <label className="text-xs text-gray-400 cursor-pointer hover:text-white" title="Manual File Upload">
                        📂 Import
                        <input
                            type="file"
                            multiple
                            accept=".yaml,.yml,.pgm,.json"
                            onChange={handleFileUpload}
                            className="hidden"
                        />
                    </label>
                </div>

                {/* Toolbar */}
                <div className="flex-1 flex gap-1 overflow-x-auto">
                    {[
                        { id: 'pan', label: '✋ Pan', mode: 'pan' },
                        { id: 'select', label: '🖱️ Select', mode: 'select' },
                        { id: 'point', label: '📍 Point', mode: 'add-waypoint' },
                        { id: 'path', label: '〰️ Path', mode: 'draw-path' },
                        { id: 'zone', label: '⬠ Zone', mode: 'draw-zone' },
                        { id: 'brush', label: '🖌️ Brush', mode: 'brush' },
                    ].map((tool) => (
                        <button
                            key={tool.id}
                            onClick={() => dispatch({ type: 'SET_MODE', payload: tool.mode as any })}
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

                {/* Left: Elements List (Fixed Width) */}
                <aside
                    className="w-32 flex-none bg-gray-800 border-r border-gray-700 overflow-y-auto z-20 flex flex-col"
                    style={{ width: '8rem', flex: 'none' }}
                >
                    <ElementsList
                        annotations={state.annotations}
                        selectedId={state.selectedId}
                        onSelect={(id, type) => dispatch({ type: 'SELECT_ITEM', payload: { id, type } })}
                    />
                </aside>

                {/* Center: Map Canvas (Flexible Width) */}
                <div className="flex-1 relative bg-black min-w-0">
                    <MapCanvas
                        image={state.annotations.mapMetadata.image}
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
                        brushSize={state.brushSize}
                        brushValue={state.brushValue}
                        onMapImageUpdate={(url) => dispatch({ type: 'UPDATE_MAP_IMAGE', payload: url })}
                        showControls={showControls}
                        onControlPointDrag={handleControlPointDrag}
                    />
                </div>

                {/* Right: Properties Panel (Fixed Width) */}
                <aside
                    className="w-80 flex-none bg-gray-800 border-l border-gray-700 overflow-y-auto flex flex-col z-20 shadow-xl"
                    style={{ width: '20rem', flex: 'none' }} // Force fixed width
                >
                    {state.mode === 'brush' ? (
                        <div className="p-4">
                            <h2 className="font-bold text-lg mb-4">Brush Settings</h2>

                            <div className="mb-4">
                                <label className="block text-sm text-gray-400 mb-1">Size (square px)</label>
                                <input
                                    type="range"
                                    min="1"
                                    max="5"
                                    step="1"
                                    value={state.brushSize}
                                    onChange={(e) => dispatch({ type: 'SET_BRUSH_SIZE', payload: parseInt(e.target.value) })}
                                    className="w-full"
                                />
                                <div className="text-right text-sm text-gray-300">{state.brushSize}px</div>
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm text-gray-400 mb-2">Type</label>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => dispatch({ type: 'SET_BRUSH_VALUE', payload: 0 })}
                                        className={`flex-1 py-2 px-3 rounded text-sm border ${state.brushValue === 0
                                            ? 'bg-black border-red-500 text-white'
                                            : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'
                                            }`}
                                    >
                                        Occupied (Black)
                                    </button>
                                    <button
                                        onClick={() => dispatch({ type: 'SET_BRUSH_VALUE', payload: 255 })}
                                        className={`flex-1 py-2 px-3 rounded text-sm border ${state.brushValue === 255
                                            ? 'bg-white text-black border-red-500'
                                            : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'
                                            }`}
                                    >
                                        Free (White)
                                    </button>
                                </div>
                            </div>

                            <div className="p-3 bg-gray-800 rounded border border-gray-700 text-xs text-gray-400 mt-6">
                                <p>ℹ️ Drawing modifies the underlying map image.</p>
                                <p className="mt-1">Use 'Free' to erase obstacles.</p>
                            </div>
                        </div>
                    ) : state.selectedId && state.selectedType ? (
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
                            showControls={showControls}
                            onToggleControls={setShowControls}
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


