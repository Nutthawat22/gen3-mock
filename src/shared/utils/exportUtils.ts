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
    const mapYaml = {
        image: pgmFilename, // Point to the renowned PGM file
        resolution: metadata.resolution,
        origin: metadata.origin,
        negate: metadata.negate,
        occupied_thresh: metadata.occupied_thresh,
        free_thresh: metadata.free_thresh
    };
    await writeFile(dirHandle, `${mapName}.yaml`, yaml.dump(mapYaml));
}

export async function generateSiteConfigYaml(annotations: EditorState['annotations']): Promise<string> {
    // 1. Create a mapping of Waypoint ID -> Index
    const waypointIdToIndex = new Map<string, number>();
    annotations.waypoints.forEach((wp, index) => {
        waypointIdToIndex.set(wp.id, index);
    });

    // 2. Prepare Waypoints Data
    const waypointsData: { name: string; type: string; pose: { x: number; y: number; theta: number } }[] = annotations.waypoints.map(wp => ({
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

    // Helper for Bezier calculation
    function getBezierPoint(t: number, p0: any, cp1: any, cp2: any, p1: any) {
        const x = Math.pow(1-t, 3)*p0.x + 3*Math.pow(1-t, 2)*t*cp1.x + 3*(1-t)*Math.pow(t, 2)*cp2.x + Math.pow(t, 3)*p1.x;
        const y = Math.pow(1-t, 3)*p0.y + 3*Math.pow(1-t, 2)*t*cp1.y + 3*(1-t)*Math.pow(t, 2)*cp2.y + Math.pow(t, 3)*p1.y;
        return { x, y };
    }
    
    // Helper to calc distance for sampling
    function dist(p1: any, p2: any) {
        return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
    }

    // 4. Prepare Paths Data (Convert UUIDs to Indices & Discretize Curves)
    const routesData = annotations.paths.map(path => {
        const routeIndices: number[] = [];
        const pathWaypoints = path.waypoints.map(id => annotations.waypoints.find(w => w.id === id)).filter(w => !!w);

        if (pathWaypoints.length < 2) return { name: path.name, waypoints: [], type: path.type };

        for (let i = 0; i < pathWaypoints.length - 1; i++) {
            const startWp = pathWaypoints[i];
            const endWp = pathWaypoints[i+1];
            
            const startIndex = waypointIdToIndex.get(startWp!.id);
            if (startIndex !== undefined) routeIndices.push(startIndex);

            // Check for Controls
            if (path.controls && path.controls[i]) {
                const [c1, c2] = path.controls[i];
                
                // Estimate length for sampling
                const l = dist(startWp!.position, endWp!.position); 
                const stepSize = 0.2; 
                const steps = Math.max(5, Math.floor(l / stepSize)); 

                for (let s = 1; s < steps; s++) {
                    const t = s / steps;
                    const p = getBezierPoint(t, startWp!.position, c1, c2, endWp!.position);
                    
                    // Add this 'virtual' waypoint to the main export list
                    const virtualIndex = waypointsData.length;
                    waypointsData.push({
                        name: `${path.name}_node_${i}_${s}`,
                        type: 'virtual_node',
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
        
        // Add final point of the whole path
        const lastWp = pathWaypoints[pathWaypoints.length - 1];
        const lastIndex = waypointIdToIndex.get(lastWp!.id);
        if (lastIndex !== undefined) routeIndices.push(lastIndex);

        return {
            name: path.name,
            waypoints: routeIndices, 
            type: path.type
        };
    });

    // 5. Construct Unified Object
    const siteConfig = {
        waypoints: waypointsData,
        keepout_zones: zonesData, // Keeping snake_case for ROS conventions
        patrol_routes: routesData
    };

    // 6. Export to YAML
    return yaml.dump(siteConfig).replace(/'y':/g, 'y:');
}

export async function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = reader.result as string;
            // Remove data url prefix (e.g. "data:image/x-portable-graymap;base64,")
            const base64Content = base64String.split(',')[1];
            resolve(base64Content);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

// Prepare Payload for API
export async function createApiPayload(state: EditorState, mapName: string) {
    const metadata = state.annotations.mapMetadata;
    const pgmFilename = `${mapName}.pgm`;

    // 1. Generate PGM Blob -> Base64
    const pgmBlob = await generatePGMBlob(metadata.image, metadata.width, metadata.height);
    if (!pgmBlob) throw new Error("Failed to generate PGM");
    const pgmBase64 = await blobToBase64(pgmBlob);

    // 2. Generate Map YAML (config for the PGM)
    const mapYamlObj = {
        image: pgmFilename,
        resolution: metadata.resolution,
        origin: metadata.origin,
        negate: metadata.negate,
        occupied_thresh: metadata.occupied_thresh,
        free_thresh: metadata.free_thresh,
        mode: 'trinary'
    };
    const mapYaml = yaml.dump(mapYamlObj).replace(/'y':/g, 'y:');

    // 3. Generate Robot Custom (Site Config)
    const robotCustom = await generateSiteConfigYaml(state.annotations);

    // 4. Editor Custom (Raw State)
    const editorCustom = state.annotations;

    return {
        map_name: mapName,
        pgm_data: pgmBase64,
        yaml_data: mapYaml,
        robot_custom: robotCustom,
        editor_custom: editorCustom
    };
}

async function exportSiteConfig(dirHandle: any, annotations: EditorState['annotations']) {
    const dumpConfig = await generateSiteConfigYaml(annotations);
    await writeFile(dirHandle, 'site_config.yaml', dumpConfig);
}

// Map Data Generation for API Export
export async function generateMapData(state: EditorState, mapName: string) {
    const metadata = state.annotations.mapMetadata;
    const pgmFilename = `${mapName}.pgm`;

    // 1. Generate PGM Blob
    const pgmBlob = await generatePGMBlob(metadata.image, metadata.width, metadata.height);

    // 2. Generate Map YAML (config for the PGM)
    const mapYamlObj = {
        image: pgmFilename,
        resolution: metadata.resolution,
        origin: metadata.origin,
        negate: metadata.negate,
        occupied_thresh: metadata.occupied_thresh,
        free_thresh: metadata.free_thresh
    };
    const mapYaml = yaml.dump(mapYamlObj).replace(/'y':/g, 'y:');

    // 3. Generate Site Config / Annotations
    // We send the raw annotations state as 'json' for full restoration capability
    const jsonContent = JSON.stringify(state.annotations);
    
    return {
        mapName,
        pgm: pgmBlob,
        yaml: mapYaml,
        json: jsonContent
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
                // Simple average:
                const r = imageData.data[i * 4];
                const g = imageData.data[i * 4 + 1];
                const b = imageData.data[i * 4 + 2];
                // Standard luma: 0.299r + 0.587g + 0.114b, but simple map usually R=G=B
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
