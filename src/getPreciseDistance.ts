/**
 * Calculate the distance between two geographic points using latitude and longitude
 * Based on the formula from: https://vldb.gsi.go.jp/sokuchi/surveycalc/surveycalc/algorithm/bl2st/bl2st.htm
 *
 * @param lat1 - Latitude of point 1 in decimal degrees
 * @param lon1 - Longitude of point 1 in decimal degrees
 * @param lat2 - Latitude of point 2 in decimal degrees
 * @param lon2 - Longitude of point 2 in decimal degrees
 * @returns Distance between the two points in meters
 */
export const calculateDistance = (
	lat1: number,
	lon1: number,
	lat2: number,
	lon2: number,
): number => {
	// Convert latitude and longitude from degrees to radians
	const phi1 = (lat1 * Math.PI) / 180; // latitude of point 1 in radians
	const lambda1 = (lon1 * Math.PI) / 180; // longitude of point 1 in radians
	const phi2 = (lat2 * Math.PI) / 180; // latitude of point 2 in radians
	const lambda2 = (lon2 * Math.PI) / 180; // longitude of point 2 in radians

	// WGS84 ellipsoid parameters
	const a = 6378137.0; // semi-major axis in meters
	const f = 1 / 298.257223563; // flattening
	const b = a * (1 - f); // semi-minor axis

	// Calculate the difference in longitude
	const L = lambda2 - lambda1;

	// Calculate U (reduced latitude)
	const U1 = Math.atan((1 - f) * Math.tan(phi1));
	const U2 = Math.atan((1 - f) * Math.tan(phi2));

	// Calculate initial values
	const sinU1 = Math.sin(U1);
	const cosU1 = Math.cos(U1);
	const sinU2 = Math.sin(U2);
	const cosU2 = Math.cos(U2);

	// Initialize lambda to L
	let lambda = L;
	let lambdaP: number;
	let sinLambda: number;
	let cosLambda: number;
	let sigma: number;
	let sinSigma: number;
	let cosSigma: number;
	let sinAlpha: number;
	let cos2Alpha: number;
	let cos2SigmaM: number;
	let C: number;

	// Iteration limit and precision
	const iterLimit = 100;
	const epsilon = 1e-12;

	// Vincenty's formula iteration
	let iterations = 0;
	do {
		sinLambda = Math.sin(lambda);
		cosLambda = Math.cos(lambda);
		sinSigma = Math.sqrt(
			Math.pow(cosU2 * sinLambda, 2) +
				Math.pow(cosU1 * sinU2 - sinU1 * cosU2 * cosLambda, 2),
		);

		// Check for coincident points
		if (sinSigma === 0) {
			return 0;
		}

		cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLambda;
		sigma = Math.atan2(sinSigma, cosSigma);
		sinAlpha = (cosU1 * cosU2 * sinLambda) / sinSigma;
		cos2Alpha = 1 - sinAlpha * sinAlpha;

		// Handle the equator special case
		cos2SigmaM =
			cos2Alpha !== 0 ? cosSigma - (2 * sinU1 * sinU2) / cos2Alpha : 0;

		C = (f / 16) * cos2Alpha * (4 + f * (4 - 3 * cos2Alpha));
		lambdaP = lambda;
		lambda =
			L +
			(1 - C) *
				f *
				sinAlpha *
				(sigma +
					C *
						sinSigma *
						(cos2SigmaM + C * cosSigma * (-1 + 2 * Math.pow(cos2SigmaM, 2))));

		iterations++;
	} while (Math.abs(lambda - lambdaP) > epsilon && iterations < iterLimit);

	// If iteration didn't converge, return approximate distance
	if (iterations >= iterLimit) {
		console.warn("Vincenty formula didn't converge");
		// Fall back to haversine formula
		return haversineDistance(lat1, lon1, lat2, lon2);
	}

	// Calculate distance
	const uSquared = (cos2Alpha * (a * a - b * b)) / (b * b);
	const A =
		1 +
		(uSquared / 16384) *
			(4096 + uSquared * (-768 + uSquared * (320 - 175 * uSquared)));
	const B =
		(uSquared / 1024) *
		(256 + uSquared * (-128 + uSquared * (74 - 47 * uSquared)));
	const deltaSigma =
		B *
		sinSigma *
		(cos2SigmaM +
			(B / 4) *
				(cosSigma * (-1 + 2 * Math.pow(cos2SigmaM, 2)) -
					(B / 6) *
						cos2SigmaM *
						(-3 + 4 * Math.pow(sinSigma, 2)) *
						(-3 + 4 * Math.pow(cos2SigmaM, 2))));

	const distance = b * A * (sigma - deltaSigma);

	return distance;
};

/**
 * Haversine formula - used as fallback when Vincenty formula doesn't converge
 */
function haversineDistance(
	lat1: number,
	lon1: number,
	lat2: number,
	lon2: number,
): number {
	const R = 6371000; // Earth's radius in meters
	const phi1 = (lat1 * Math.PI) / 180;
	const phi2 = (lat2 * Math.PI) / 180;
	const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
	const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

	const a =
		Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
		Math.cos(phi1) *
			Math.cos(phi2) *
			Math.sin(deltaLambda / 2) *
			Math.sin(deltaLambda / 2);
	const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
	const distance = R * c;

	return distance;
}

// Example usage:
// const distance = calculateDistance(35.6895, 139.6917, 34.6937, 135.5022); // Tokyo to Osaka
