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

async function exportSiteConfig(dirHandle: any, annotations: EditorState['annotations']) {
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

    // 4. Prepare Paths Data (Convert UUIDs to Indices)
    const routesData = annotations.paths.map(path => {
        // Map waypoint UUIDs to their index in the waypointsData array
        const waypointIndices = path.waypoints
            .map(id => waypointIdToIndex.get(id))
            .filter(index => index !== undefined) as number[];

        return {
            name: path.name,
            waypoints: waypointIndices, // Now standard indices: [0, 2, 5]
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
    const dumpConfig = yaml.dump(siteConfig).replace(/'y':/g, 'y:');
    
    await writeFile(dirHandle, 'site_config.yaml', dumpConfig);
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
