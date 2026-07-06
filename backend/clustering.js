function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function calculateSpatioTemporalDistance(lat1, lon1, rt1, lat2, lon2, rt2) {
    const physDist = calculateDistance(lat1, lon1, lat2, lon2);
    const timeDist = Math.abs(rt1 - rt2);
    // Weight time difference so it roughly matches physical scale.
    // PhysDist is often 0-150. Time window is 0-1000. 0.05 scaling keeps time influential.
    return physDist + (timeDist * 0.05);
}

function dbscan(customers, k, maxIterations = 100) {
    // If fewer customers than k, make each customer their own cluster
    if (k >= customers.length) {
        return customers.map(c => [c]);
    }
    
    // Pick initial k randomly (shuffle then slice)
    let shuffled = [...customers].sort(() => 0.5 - Math.random());
    let centroids = shuffled.slice(0, k).map(c => ({ 
        lat: parseFloat(c.Latitude), 
        lon: parseFloat(c.Longitude),
        rt: parseFloat(c.ReadyTime) || 0
    }));
    
    let clusters = Array(k).fill().map(() => []);
    
    for (let iter = 0; iter < maxIterations; iter++) {
        clusters = Array(k).fill().map(() => []);
        
        // Assign to nearest centroid
        customers.forEach(customer => {
            let minDist = Infinity;
            let clusterIdx = 0;
            centroids.forEach((centroid, idx) => {
                const dist = calculateSpatioTemporalDistance(
                    parseFloat(customer.Latitude), parseFloat(customer.Longitude), parseFloat(customer.ReadyTime) || 0,
                    centroid.lat, centroid.lon, centroid.rt
                );
                if (dist < minDist) {
                    minDist = dist;
                    clusterIdx = idx;
                }
            });
            clusters[clusterIdx].push(customer);
        });
        
        // Recompute centroids
        let changed = false;
        centroids.forEach((centroid, idx) => {
            if (clusters[idx].length === 0) {
                // If a cluster is empty, pick a random point to re-seed
                const randomPoint = customers[Math.floor(Math.random() * customers.length)];
                centroid.lat = parseFloat(randomPoint.Latitude);
                centroid.lon = parseFloat(randomPoint.Longitude);
                centroid.rt = parseFloat(randomPoint.ReadyTime) || 0;
                changed = true;
                return;
            }
            
            const sumLat = clusters[idx].reduce((sum, c) => sum + parseFloat(c.Latitude), 0);
            const sumLon = clusters[idx].reduce((sum, c) => sum + parseFloat(c.Longitude), 0);
            const sumRt = clusters[idx].reduce((sum, c) => sum + (parseFloat(c.ReadyTime) || 0), 0);
            
            const newLat = sumLat / clusters[idx].length;
            const newLon = sumLon / clusters[idx].length;
            const newRt = sumRt / clusters[idx].length;
            
            if (Math.abs(centroid.lat - newLat) > 0.0001 || Math.abs(centroid.lon - newLon) > 0.0001 || Math.abs(centroid.rt - newRt) > 0.1) {
                changed = true;
            }
            
            centroid.lat = newLat;
            centroid.lon = newLon;
            centroid.rt = newRt;
        });
        
        if (!changed) break;
    }
    
    // Filter out any accidentally empty clusters
    return clusters.filter(c => c.length > 0);
}

module.exports = { calculateDistance, calculateSpatioTemporalDistance, dbscan };
