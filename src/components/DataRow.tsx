import type { CSSProperties } from 'react';

interface DataRowProps {
    label: string;
    value: string | number;
    unit?: string;
}

export function DataRow({ label, value, unit }: DataRowProps) {
    return (
        <p style={rowStyle}>
            <span style={labelStyle}>{label}:</span>
            <span style={valueStyle}>
                {value}{unit && ` ${unit}`}
            </span>
        </p>
    );
}

const rowStyle: CSSProperties = {
    margin: '8px 0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
};

const labelStyle: CSSProperties = {
    color: '#94a3b8',
    fontWeight: '500'
};

const valueStyle: CSSProperties = {
    color: '#fff',
    fontWeight: '600'
};