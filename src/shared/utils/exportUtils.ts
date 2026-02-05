import type { EditorState, MapMetadata, Path } from '../../types/map-editor.types';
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

export async function exportRobotConfig(state: EditorState) {
    try {
        // @ts-ignore - File System Access API types might not be fully available
        const rootHandle = await window.showDirectoryPicker();
        
        // Create folder structure
        const configDir = await getDirectory(rootHandle, 'robot_config');
        const mapsDir = await getDirectory(configDir, 'maps');
        const navDir = await getDirectory(configDir, 'navigation');
        const missionsDir = await getDirectory(configDir, 'missions');

        // 1. Export Map (PGM + YAML)
        await exportMapFiles(mapsDir, state.annotations.mapMetadata);

        // 2. Export Navigation (Waypoints, Zones, Params)
        await exportNavigationFiles(navDir, state.annotations);

        // 3. Export Missions (Paths)
        await exportMissionsFiles(missionsDir, state.annotations.paths);

        alert('Export successful!');
    } catch (error) {
        console.error('Export failed:', error);
        if ((error as Error).name !== 'AbortError') {
             alert('Export failed. See console for details.');
        }
    }
}

async function exportMapFiles(dirHandle: any, metadata: MapMetadata) {
    // Generate YAML
    const mapYaml = {
        image: 'map.pgm',
        resolution: metadata.resolution,
        origin: metadata.origin,
        negate: metadata.negate,
        occupied_thresh: metadata.occupied_thresh,
        free_thresh: metadata.free_thresh
    };
    await writeFile(dirHandle, 'map.yaml', yaml.dump(mapYaml));

    // Generate PGM
    // We need to fetch the image data from the URL in metadata
    // metadata.image is a Data URL
    const pgmBlob = await generatePGMBlob(metadata.image, metadata.width, metadata.height);
    if (pgmBlob) {
        await writeFile(dirHandle, 'map.pgm', pgmBlob);
    }
}

async function exportNavigationFiles(dirHandle: any, annotations: EditorState['annotations']) {
    // Waypoints
    const waypointsData = {
        waypoints: annotations.waypoints.map(wp => ({
            name: wp.name,
            type: wp.type,
            pose: {
                x: Number(wp.position.x.toFixed(4)),
                y: Number(wp.position.y.toFixed(4)),
                theta: Number(wp.orientation.toFixed(4))
            }
        }))
    };
    // Post-process to remove quotes around 'y' key (js-yaml quotes it for YAML 1.1 safety)
    const dumpWaypoints = yaml.dump(waypointsData).replace(/'y':/g, 'y:');
    await writeFile(dirHandle, 'waypoints.yaml', dumpWaypoints);

    // Keepout Zones
    const zonesData = {
        keepout_zones: annotations.zones.map(zone => ({
            name: zone.name,
            type: zone.type,
            points: zone.polygon.map(p => ([
                Number(p.x.toFixed(4)),
                Number(p.y.toFixed(4))
            ]))
        }))
    };
    const dumpZones = yaml.dump(zonesData).replace(/'y':/g, 'y:');
    await writeFile(dirHandle, 'keepout_zones.yaml', dumpZones);

    // Nav2 Params (Template)
    const nav2Params = {
        amcl: {
            ros__parameters: {
                use_sim_time: true,
                alpha1: 0.2
            }
        },
        bt_navigator: {
            ros__parameters: {
                global_frame: 'map',
                robot_base_frame: 'base_link'
            }
        }
    };
    await writeFile(dirHandle, 'nav2_params.yaml', yaml.dump(nav2Params));
}

async function exportMissionsFiles(dirHandle: any, paths: Path[]) {
    const missionsData = {
        patrol_routes: paths.map(path => ({
            id: path.id,
            name: path.name,
            waypoints: path.waypoints // This relies on waypoint IDs matching previous export? 
            // Better to expand waypoints here or just list IDs? 
            // Request said "Pre-defined mission paths".
        }))
    };
    await writeFile(dirHandle, 'patrol_routes.yaml', yaml.dump(missionsData));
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
