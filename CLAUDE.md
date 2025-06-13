# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

- `npm run dev` - Start the Vite development server
- `npm run build` - Build for production (runs TypeScript compilation then Vite build)
- `npm run lint` - Run ESLint for code quality checks
- `npm run preview` - Preview the production build locally

## Project Architecture

This is a React + TypeScript + Vite application that visualizes the historical Sagamino Baseline Survey, which was foundational to Japan's modern surveying system.

### Core Structure

- **Interactive Map Visualization**: Uses MapLibre GL with GSI terrain data to show 3D topography
- **Animation System**: Multi-stage surveying process with progressive disclosure of triangulation networks
- **Distance Calculations**: Two implementations for high-precision geographic distance calculations using Vincenty's formula

### Key Dependencies

- `maplibre-gl` + `maplibre-gl-gsi-terrain` - 3D mapping with Japanese terrain data
- `@turf/turf` - Geospatial calculations and GeoJSON manipulation
- `framer-motion` - Animation library (though currently unused in main component)
- `react` v19 - Latest React with modern hooks

### Data Structure

The application models historical surveying stages:
1. **Baseline Points** (下溝村/座間村) - The original measured baseline
2. **First Triangulation** (鳶尾山/長津田村) - Primary triangulation expansion  
3. **Second Triangulation** (連光寺村/浅間山) - Secondary network expansion
4. **Final Triangulation** (丹沢山/鹿野山/日本経緯度原点) - Connection to Japan's geodetic origin

### Animation Flow

The app progresses through 5 animation steps (0-4), each revealing new triangulation networks and updating map layers dynamically. Each step includes:
- GeoJSON layer updates for survey lines
- Map view adjustments and camera positioning
- Historical context descriptions
- Interactive popups with surveying details

### Distance Calculation Modules

- `calculateDistance.ts` - Vincenty's formula implementation with haversine fallback
- `getPreciseDistance.ts` - Alternative implementation with slightly different parameter order
- Both use WGS84 ellipsoid parameters for high accuracy

Note: There are currently two similar distance calculation files that should be consolidated.