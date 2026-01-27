import React from 'react';
import { Image, Layer } from 'react-konva';
import useImage from 'use-image';
import type { MapMetadata } from '../../../types/map-editor.types';

interface MapLayerProps {
    image: string; // URL or base64 of the PGM image
    metadata: MapMetadata;
}

export const MapLayer: React.FC<MapLayerProps> = ({ image, metadata }) => {
    const [img] = useImage(image);

    if (!img) return null;

    return (
        <Layer listening={false}>
            {/* 
         The map image is drawn at 0,0 of the canvas. 
         We assume the canvas size matches the image size (metadata.width x metadata.height).
         The scaling/zooming will be handled by the Stage transform.
      */}
            <Image
                image={img}
                width={metadata.width}
                height={metadata.height}
                opacity={1}
            />
        </Layer>
    );
};
