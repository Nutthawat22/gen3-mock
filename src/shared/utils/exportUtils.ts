import type { EditorState, MapMetadata } from '../../types/map-editor.types';
import yaml from 'js-yaml';

// Helper to write a file to a directory handle
async function writeFile(dirHandle: any, filename: string, content: string | Blob | BufferSource) {
    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
}

// Helper to get or create a directory
async function getDirectory(dirHandle: any, dirName: string) {
    return await dirHandle.getDirectoryHandle(dirName, { create: true });
}

export async function saveMapToDisk(state: EditorState, mapName: string) {
    if (!mapName || mapName.trim() === "") {
        alert("Please enter a map name.");
        return;
    }

    try {
        // @ts-ignore - File System Access API
        const rootHandle = await window.showDirectoryPicker();
        
        // Create the map folder
        const mapDirHandle = await getDirectory(rootHandle, mapName);

        // 1. Export Map Files (PGM + YAML)
        await exportMapFiles(mapDirHandle, state.annotations.mapMetadata, mapName);

        // 2. Export Site Config (Waypoints, Zones, Paths)
        await exportSiteConfig(mapDirHandle, state.annotations);

        // 3. Export Editor State (JSON) for re-editing
        await writeFile(mapDirHandle, 'map_annotations.json', JSON.stringify(state.annotations, null, 2));

        alert(`Map "${mapName}" saved successfully!`);
    } catch (error) {
        console.error('Save failed:', error);
        if ((error as Error).name !== 'AbortError') {
             alert('Save failed. See console for details.');
        }
    }
}

async function exportMapFiles(dirHandle: any, metadata: MapMetadata, mapName: string) {
    // Generate PGM
    const pgmBlob = await generatePGMBlob(metadata.image, metadata.width, metadata.height);
    const pgmFilename = `${mapName}.pgm`;

    if (pgmBlob) {
        await writeFile(dirHandle, pgmFilename, pgmBlob);
    }

    // Generate YAML
    const mapYaml = generateYamlContent(metadata, pgmFilename);
    await writeFile(dirHandle, `${mapName}.yaml`, mapYaml);
}

// Refactored to return the content string
function generateYamlContent(metadata: MapMetadata, pgmFilename: string): string {
    const mapYaml = {
        image: pgmFilename,
        resolution: metadata.resolution,
        origin: metadata.origin,
        negate: metadata.negate,
        occupied_thresh: metadata.occupied_thresh,
        free_thresh: metadata.free_thresh
    };
    // Ensure 'y' property in origin is not quoted if possible, though standard yaml.dump handles it.
    // The replace trick was used before, keeping it for consistency.
    return yaml.dump(mapYaml).replace(/'y':/g, 'y:');
}

async function exportSiteConfig(dirHandle: any, annotations: EditorState['annotations']) {
    const siteConfig = generateSiteConfig(annotations);
    const dumpConfig = yaml.dump(siteConfig).replace(/'y':/g, 'y:');
    await writeFile(dirHandle, 'site_config.yaml', dumpConfig);
}

// Extracted logic for generating Site Config object
function generateSiteConfig(annotations: EditorState['annotations']) {
    // 1. Create a mapping of Waypoint ID -> Index
    const waypointIdToIndex = new Map<string, number>();
    annotations.waypoints.forEach((wp, index) => {
        waypointIdToIndex.set(wp.id, index);
    });

    // 2. Prepare Waypoints Data
    const waypointsData = annotations.waypoints.map(wp => ({
        name: wp.name,
        type: wp.type,
        pose: {
            x: Number(wp.position.x.toFixed(4)),
            y: Number(wp.position.y.toFixed(4)),
            theta: Number(wp.orientation.toFixed(4))
        }
    }));

    // 3. Prepare Zones Data
    const zonesData = annotations.zones.map(zone => ({
        name: zone.name,
        type: zone.type,
        points: zone.polygon.map(p => ([
            Number(p.x.toFixed(4)),
            Number(p.y.toFixed(4))
        ]))
    }));

    // Helper ...
    function getBezierPoint(t: number, p0: any, cp1: any, cp2: any, p1: any) {
        const x = Math.pow(1-t, 3)*p0.x + 3*Math.pow(1-t, 2)*t*cp1.x + 3*(1-t)*Math.pow(t, 2)*cp2.x + Math.pow(t, 3)*p1.x;
        const y = Math.pow(1-t, 3)*p0.y + 3*Math.pow(1-t, 2)*t*cp1.y + 3*(1-t)*Math.pow(t, 2)*cp2.y + Math.pow(t, 3)*p1.y;
        return { x, y };
    }
    
    function dist(p1: any, p2: any) {
        return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
    }

    // 4. Prepare Paths Data
    const routesData = annotations.paths.map(path => {
        const routeIndices: number[] = [];
        const pathWaypoints = path.waypoints.map(id => annotations.waypoints.find(w => w.id === id)).filter(w => !!w);

        if (pathWaypoints.length < 2) return { name: path.name, waypoints: [], type: path.type };

        for (let i = 0; i < pathWaypoints.length - 1; i++) {
            const startWp = pathWaypoints[i];
            const endWp = pathWaypoints[i+1];
            
            const startIndex = waypointIdToIndex.get(startWp!.id);
            if (startIndex !== undefined) routeIndices.push(startIndex);

            if (path.controls && path.controls[i]) {
                const [c1, c2] = path.controls[i];
                const l = dist(startWp!.position, endWp!.position); 
                const stepSize = 0.2; 
                const steps = Math.max(5, Math.floor(l / stepSize)); 

                for (let s = 1; s < steps; s++) {
                    const t = s / steps;
                    const p = getBezierPoint(t, startWp!.position, c1, c2, endWp!.position);
                    const virtualIndex = waypointsData.length;
                    waypointsData.push({
                        name: `${path.name}_node_${i}_${s}`,
                        type: 'virtual_node' as any, // Cast to any to bypass strict type check for now
                        pose: {
                            x: Number(p.x.toFixed(4)),
                            y: Number(p.y.toFixed(4)),
                            theta: 0
                        }
                    });
                    routeIndices.push(virtualIndex);
                }
            }
        }
        
        const lastWp = pathWaypoints[pathWaypoints.length - 1];
        const lastIndex = waypointIdToIndex.get(lastWp!.id);
        if (lastIndex !== undefined) routeIndices.push(lastIndex);

        return {
            name: path.name,
            waypoints: routeIndices, 
            type: path.type
        };
    });

    return {
        waypoints: waypointsData,
        keepout_zones: zonesData,
        patrol_routes: routesData
    };
}

// Map Data Generation for API Export
export async function generateMapData(state: EditorState, mapName: string) {
    const metadata = state.annotations.mapMetadata;
    const pgmFilename = `${mapName}.pgm`;

    // 1. Generate PGM Blob
    const pgmBlob = await generatePGMBlob(metadata.image, metadata.width, metadata.height);

    // 2. Generate Map YAML (config for the PGM)
    const mapYaml = generateYamlContent(metadata, pgmFilename);

    // 3. Generate Site Config (Annotated Waypoints/Zones/Paths) - This is what users edit?
    // Wait, typical "JSON" payload usually refers to the raw serialization of frontend state to allow re-editing.
    // BUT the user also requested "yaml" (likely specific map config) and "pgm".
    // AND "json" (contains custom defined edits such as waypoints, path, zones).
    // The "site_config.yaml" is essentially the export format of these annotations.
    // The "map_annotations.json" is the raw state.
    // Let's provide the raw annotations state as 'json' to allow perfect restoration.
    // And if backend needs the 'site_config', we might need to send that as another field or inside 'json'.
    // User said: "json( contains the custom defined edits such as waypoints, paths, and zones)"
    // This strongly suggests returning `state.annotations` as JSON.
    
    return {
        mapName,
        pgm: pgmBlob,
        yaml: mapYaml,
        json: JSON.stringify(state.annotations)
    };
}

// Convert Data URL to PGM Blob (P5 Binary)
async function generatePGMBlob(dataUrl: string, width: number, height: number): Promise<Blob | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) { resolve(null); return; }
            
            ctx.drawImage(img, 0, 0);
            const imageData = ctx.getImageData(0, 0, width, height);
            
            // PGM P5 Header
            const header = `P5\n${width} ${height}\n255\n`;
            
            // Binary Data (Gray scale)
            const buffer = new Uint8Array(width * height);
            for (let i = 0; i < width * height; i++) {
                // Assuming grayscale source or convert RGB to gray
                const r = imageData.data[i * 4];
                const g = imageData.data[i * 4 + 1];
                const b = imageData.data[i * 4 + 2];
                buffer[i] = Math.round((r + g + b) / 3);
            }
            
            const headerBlob = new Blob([header], { type: 'text/plain' });
            const dataBlob = new Blob([buffer], { type: 'application/octet-stream' });
            
            resolve(new Blob([headerBlob, dataBlob], { type: 'image/x-portable-graymap' }));
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
    });
}
