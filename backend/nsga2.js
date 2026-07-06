const { calculateDistance, dbscan } = require('./clustering');

const AVG_SPEED_KMH = 40; // Assume 40 km/h average speed

// Helper mapping function: order elements of an array based on a reference permutation
function getOrderedRoute(clusterCustomers, globalPermutation) {
    return globalPermutation.filter(c => clusterCustomers.includes(c));
}

function evaluateFitness(ind, clustersMap, depot, objectivesConfigs) {
    const k = ind.k;
    const clusters = clustersMap[k];
    const routes = clusters.map(cluster => {
        const ordered = getOrderedRoute(cluster, ind.permutation);
        if (depot && ordered.length > 0) {
            // Start at depot, visit customers, return to depot
            return [depot, ...ordered, depot];
        }
        return ordered;
    });
    
    let totalDistance = 0;
    let totalTime = 0;
    let timeWindowPenalties = 0; // Hard constraints: massive penalty if > 0
    let maxAgentDistance = 0;
    let minAgentDistance = Infinity;

    routes.forEach(route => {
        let routeDist = 0;
        let currentTime = 0; // Starts at 0 when leaving depot

        for (let i = 0; i < route.length - 1; i++) {
            const current = route[i];
            const next = route[i+1];

            const dist = calculateDistance(
                parseFloat(current.Latitude), parseFloat(current.Longitude),
                parseFloat(next.Latitude), parseFloat(next.Longitude)
            );
            routeDist += dist;
            
            // Travel time to next node (minutes)
            const travelTime = (dist / AVG_SPEED_KMH) * 60; 
            currentTime += travelTime;

            // Wait if arrived early
            if (next.ReadyTime !== undefined && currentTime < next.ReadyTime) {
                currentTime = next.ReadyTime;
            }

            // Penalty if arrived late (Hard Constraint)
            if (next.DueDate !== undefined && currentTime > next.DueDate) {
                timeWindowPenalties += (currentTime - next.DueDate) * 100000; 
            }

            // Add service time
            if (next.ServiceTime !== undefined) {
                currentTime += next.ServiceTime;
            }
        }
        
        totalDistance += routeDist;
        totalTime += currentTime; // Total time for this agent including waiting and service

        if (routeDist > maxAgentDistance) maxAgentDistance = routeDist;
        if (routeDist < minAgentDistance) minAgentDistance = routeDist;
    });

    if (routes.length === 0) {
        maxAgentDistance = 0;
        minAgentDistance = 0;
    }

    const balance = maxAgentDistance - (minAgentDistance === Infinity ? 0 : minAgentDistance);

    const fitness = {
        distance: totalDistance + timeWindowPenalties,
        time: (totalTime / 60) + timeWindowPenalties, // Convert total minutes back to hours for display, plus penalties
        agents: k + (timeWindowPenalties > 0 ? 999 : 0), // Penalize agents too so invalid solutions are always dominated
        balance: balance + timeWindowPenalties
    };

    // Extract only the objectives requested by the user
    // NSGA-II minimizes all values
    ind.objectives = objectivesConfigs.map(obj => fitness[obj]);
    ind.fitnessDetails = fitness;
    ind.routes = routes;
}

// Order Crossover (OX)
function crossover(p1, p2) {
    const len = p1.permutation.length;
    const start = Math.floor(Math.random() * len);
    let end = Math.floor(Math.random() * len);
    if (start > end) {
        let temp = start;
        end = temp; // Wait, start and end swap logic
    }
    
    const childPerm = new Array(len).fill(null);
    for (let i = start; i <= end; i++) { // wait, if start > end this is skipped, need to correct
        childPerm[i] = p1.permutation[i];
    }
    
    // Fill remaining from p2
    let p2Idx = 0;
    for (let i = 0; i < len; i++) {
        if (childPerm[i] === null) {
            while (childPerm.includes(p2.permutation[p2Idx])) {
                p2Idx++;
            }
            childPerm[i] = p2.permutation[p2Idx];
        }
    }
    
    // Child k can be randomly inherited
    const childK = Math.random() > 0.5 ? p1.k : p2.k;
    
    return { permutation: childPerm, k: childK };
}

// Fixed OX crossover
function orderCrossover(p1, p2) {
    const len = p1.permutation.length;
    let start = Math.floor(Math.random() * len);
    let end = Math.floor(Math.random() * len);
    if(start > end) {
        let temp = start; start = end; end = temp;
    }

    let childPerm = new Array(len).fill(null);
    for(let i=start; i<=end; i++){
        childPerm[i] = p1.permutation[i];
    }

    let currentIdx = (end + 1) % len;
    for(let i=0; i<len; i++) {
        let p2Gene = p2.permutation[(end + 1 + i) % len];
        if(!childPerm.includes(p2Gene)){
            childPerm[currentIdx] = p2Gene;
            currentIdx = (currentIdx + 1) % len;
        }
    }
    const childK = Math.random() > 0.5 ? p1.k : p2.k;
    return { permutation: childPerm, k: childK };
}


// Swap Mutation
function mutate(ind, minK, maxK) {
    const len = ind.permutation.length;
    const idx1 = Math.floor(Math.random() * len);
    const idx2 = Math.floor(Math.random() * len);
    
    const temp = ind.permutation[idx1];
    ind.permutation[idx1] = ind.permutation[idx2];
    ind.permutation[idx2] = temp;
    
    // Mutate cluster k with small probability
    if (Math.random() < 0.2) {
        ind.k = Math.floor(Math.random() * (maxK - minK + 1)) + minK;
    }
}

// Fast Non-dominated Sort
function fastNonDominatedSort(population) {
    const fronts = [[]];
    
    population.forEach((p) => {
        p.dominationCount = 0;
        p.dominatedSolutions = [];
        
        population.forEach((q) => {
            let dominates = false;
            let dominated = false;
            let equal = true;

            for (let i = 0; i < p.objectives.length; i++) {
                if (p.objectives[i] < q.objectives[i]) dominates = true;
                if (p.objectives[i] > q.objectives[i]) dominated = true;
                if (p.objectives[i] !== q.objectives[i]) equal = false;
            }
            
            if (dominates && !dominated) {
                p.dominatedSolutions.push(q);
            } else if (dominated && !dominates) {
                p.dominationCount++;
            }
        });
        
        if (p.dominationCount === 0) {
            p.rank = 0;
            fronts[0].push(p);
        }
    });
    
    let i = 0;
    while (fronts[i].length > 0) {
        const nextFront = [];
        fronts[i].forEach(p => {
            p.dominatedSolutions.forEach(q => {
                q.dominationCount--;
                if (q.dominationCount === 0) {
                    q.rank = i + 1;
                    nextFront.push(q);
                }
            });
        });
        i++;
        fronts.push(nextFront);
    }
    
    fronts.pop(); // Remove the last empty front
    return fronts;
}

// Crowding Distance Calculation
function calculateCrowdingDistance(front) {
    const numIndividuals = front.length;
    if (numIndividuals === 0) return;
    
    front.forEach(p => p.crowdingDistance = 0);
    const numObjectives = front[0].objectives.length;
    
    for (let i = 0; i < numObjectives; i++) {
        front.sort((a, b) => a.objectives[i] - b.objectives[i]);
        
        front[0].crowdingDistance = Infinity;
        front[numIndividuals - 1].crowdingDistance = Infinity;
        
        const fMin = front[0].objectives[i];
        const fMax = front[numIndividuals - 1].objectives[i];
        
        if (fMax === fMin) continue;
        
        for (let j = 1; j < numIndividuals - 1; j++) {
            front[j].crowdingDistance += (front[j+1].objectives[i] - front[j-1].objectives[i]) / (fMax - fMin);
        }
    }
}

// NSGA-II Main Loop
function runNSGA2(customers, depot, objectivesConfigs, populationSize = 50, generations = 50) {
    const maxAgents = Math.min(customers.length, 5); 
    const minAgents = Math.min(customers.length, 2);
    
    // Pre-calculate clusters for different K
    const clustersMap = {};
    for (let k = minAgents; k <= maxAgents; k++) {
        clustersMap[k] = dbscan(customers, k);
    }
    
    // Initialize random population
    let population = [];
    for (let i = 0; i < populationSize; i++) {
        const perm = [...customers].sort(() => Math.random() - 0.5);
        const k = Math.floor(Math.random() * (maxAgents - minAgents + 1)) + minAgents;
        population.push({ permutation: perm, k: k });
    }
    
    // Evaluate initial population
    population.forEach(ind => evaluateFitness(ind, clustersMap, depot, objectivesConfigs));
    
    // Sort and calculate crowding distance for initial generation parent selection
    const initialFronts = fastNonDominatedSort(population);
    initialFronts.forEach(front => calculateCrowdingDistance(front));
    
    for (let gen = 0; gen < generations; gen++) {
        // Shared tournament selection for this generation
        const tournamentSelect = () => {
            const ind1 = population[Math.floor(Math.random() * population.length)];
            const ind2 = population[Math.floor(Math.random() * population.length)];
            
            // Prefer lower (better) Pareto Rank
            if (ind1.rank !== ind2.rank) {
                return ind1.rank < ind2.rank ? ind1 : ind2;
            }
            // If same rank, prefer larger Crowding Distance (more diverse)
            return (ind1.crowdingDistance || 0) > (ind2.crowdingDistance || 0) ? ind1 : ind2;
        };

        const offspring = [];
        // Generate offspring via tournament selection and genetic operators
        for (let i = 0; i < populationSize; i++) {
            const p1 = tournamentSelect();
            const p2 = tournamentSelect();

            // Crossover
            let child = orderCrossover(p1, p2);
            
            // Mutation
            if (Math.random() < 0.1) {
                mutate(child, minAgents, maxAgents);
            }
            
            offspring.push(child);
        }
        
        offspring.forEach(ind => evaluateFitness(ind, clustersMap, depot, objectivesConfigs));
        
        // Combine populations
        const combined = population.concat(offspring);
        
        // Non-dominated sort
        const fronts = fastNonDominatedSort(combined);
        
        // Select next generation
        population = [];
        let i = 0;
        while (i < fronts.length && population.length + fronts[i].length <= populationSize) {
            calculateCrowdingDistance(fronts[i]);
            population.push(...fronts[i]);
            i++;
        }
        
        if (population.length < populationSize && i < fronts.length) {
            calculateCrowdingDistance(fronts[i]);
            fronts[i].sort((a, b) => b.crowdingDistance - a.crowdingDistance);
            population.push(...fronts[i].slice(0, populationSize - population.length));
        }
    }
    
    const paretoFront = fastNonDominatedSort(population)[0];
    
    // Return unique solutions from Pareto front to avoid sending identical routes
    const uniqueSolutions = [];
    const seenFitness = new Set();
    
    paretoFront.forEach(sol => {
        const hash = sol.objectives.join('-');
        if (!seenFitness.has(hash)) {
            seenFitness.add(hash);
            uniqueSolutions.push(sol);
        }
    });

    return uniqueSolutions;
}

module.exports = { runNSGA2 };
