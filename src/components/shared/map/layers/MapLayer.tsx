import React from 'react';
import { Image, Layer } from 'react-konva';
import Konva from 'konva';
import useImage from 'use-image';
import type { MapMetadata } from '../../../../types/map-editor.types';

interface MapLayerProps {
    image: string; // URL or base64 of the PGM image
    imageRef?: HTMLCanvasElement | HTMLImageElement | null;
    metadata: MapMetadata;
    version?: number;
}

export const MapLayer = React.memo<MapLayerProps>(({ image, imageRef, metadata, version }) => {
    const [img] = useImage(image);
    const imageNodeRef = React.useRef<Konva.Image>(null);

    // Prefer the imageRef (live canvas) if available, otherwise fallback to loaded image
    const displayImage = imageRef || img;

    // Force redraw when version changes (brush strokes)
    React.useEffect(() => {
        if (imageNodeRef.current) {
            const layer = imageNodeRef.current.getLayer();
            if (layer) {
                layer.batchDraw();
            }
        }
    }, [version]);

    if (!displayImage) return null;

    return (
        <Layer listening={false}>
            {/* 
         The map image is drawn at 0,0 of the canvas. 
         We assume the canvas size matches the image size (metadata.width x metadata.height).
         The scaling/zooming will be handled by the Stage transform.
      */}
            <Image
                ref={imageNodeRef}
                image={displayImage}
                width={metadata.width}
                height={metadata.height}
                opacity={1}
            />
        </Layer>
    );
});
