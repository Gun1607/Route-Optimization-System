const { calculateDistance, dbscan } = require('./clustering');

const AVG_SPEED_KMH = 40;

function getOrderedRoute(clusterCustomers, globalPermutation) {
    return globalPermutation.filter(c => clusterCustomers.includes(c));
}

function evaluateFitness(ind, clustersMap, depot, objectivesConfigs) {
    const k = ind.k;
    const clusters = clustersMap[k];
    const routes = clusters.map(cluster => {
        const ordered = getOrderedRoute(cluster, ind.permutation);
        if (depot && ordered.length > 0) {
            return [depot, ...ordered, depot];
        }
        return ordered;
    });
    
    let totalDistance = 0;
    let totalTime = 0;
    let timeWindowPenalties = 0; 
    let maxAgentDistance = 0;
    let minAgentDistance = Infinity;

    routes.forEach(route => {
        let routeDist = 0;
        let currentTime = 0;

        for (let i = 0; i < route.length - 1; i++) {
            const current = route[i];
            const next = route[i+1];

            const dist = calculateDistance(
                parseFloat(current.Latitude), parseFloat(current.Longitude),
                parseFloat(next.Latitude), parseFloat(next.Longitude)
            );
            routeDist += dist;
            
            const travelTime = (dist / AVG_SPEED_KMH) * 60; 
            currentTime += travelTime;

            if (next.ReadyTime !== undefined && currentTime < next.ReadyTime) {
                currentTime = next.ReadyTime;
            }

            if (next.DueDate !== undefined && currentTime > next.DueDate) {
                timeWindowPenalties += (currentTime - next.DueDate) * 100000; 
            }

            if (next.ServiceTime !== undefined) {
                currentTime += next.ServiceTime;
            }
        }
        
        totalDistance += routeDist;
        totalTime += currentTime;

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
        time: (totalTime / 60) + timeWindowPenalties,
        agents: k + (timeWindowPenalties > 0 ? 999 : 0),
        balance: balance + timeWindowPenalties
    };

    ind.objectives = objectivesConfigs.map(obj => fitness[obj]);
    ind.fitnessDetails = fitness;
    ind.routes = routes;
}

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

function mutate(ind, minK, maxK) {
    const len = ind.permutation.length;
    const idx1 = Math.floor(Math.random() * len);
    const idx2 = Math.floor(Math.random() * len);
    
    const temp = ind.permutation[idx1];
    ind.permutation[idx1] = ind.permutation[idx2];
    ind.permutation[idx2] = temp;
    
    if (Math.random() < 0.2) {
        ind.k = Math.floor(Math.random() * (maxK - minK + 1)) + minK;
    }
}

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
            
            if (dominates && !dominated) p.dominatedSolutions.push(q);
            else if (dominated && !dominates) p.dominationCount++;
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
    fronts.pop();
    return fronts;
}

// =========================================================
// NSGA-III Specific Functions
// =========================================================

function generateReferencePoints(numObjectives, divisions) {
    const points = [];
    function generateRecursive(point, depth, left) {
        if (depth === numObjectives - 1) {
            point.push(left / divisions);
            points.push([...point]);
            point.pop();
        } else {
            for (let i = 0; i <= left; i++) {
                point.push(i / divisions);
                generateRecursive(point, depth + 1, left - i);
                point.pop();
            }
        }
    }
    generateRecursive([], 0, divisions);
    return points;
}

function findIdealPoint(fronts, numObjectives) {
    const idealPoint = new Array(numObjectives).fill(Infinity);
    fronts.forEach(front => {
        front.forEach(p => {
            for (let i = 0; i < numObjectives; i++) {
                if (p.objectives[i] < idealPoint[i]) {
                    idealPoint[i] = p.objectives[i];
                }
            }
        });
    });
    return idealPoint;
}

function findExtremePoints(fronts, numObjectives) {
    const extremePoints = [];
    for (let i = 0; i < numObjectives; i++) {
        let maxVal = -Infinity;
        let extremePt = null;
        fronts[0].forEach(p => {
            if (p.objectives[i] > maxVal) {
                maxVal = p.objectives[i];
                extremePt = p;
            }
        });
        extremePoints.push(extremePt ? extremePt.objectives : new Array(numObjectives).fill(1));
    }
    return extremePoints;
}

function calculateIntercepts(extremePoints, idealPoint, numObjectives) {
    const intercepts = [];
    for (let i = 0; i < numObjectives; i++) {
        let maxVal = extremePoints[i][i] - idealPoint[i];
        if (maxVal < 0.0001) maxVal = 0.0001; 
        intercepts.push(maxVal);
    }
    return intercepts;
}

function normalizeObjectives(population, idealPoint, intercepts) {
    population.forEach(p => {
        p.normalizedObjectives = [];
        for (let i = 0; i < p.objectives.length; i++) {
            p.normalizedObjectives.push((p.objectives[i] - idealPoint[i]) / intercepts[i]);
        }
    });
}

function associateToReferencePoints(population, referencePoints) {
    population.forEach(p => {
        let minDistance = Infinity;
        let bestRefPointIdx = -1;
        
        referencePoints.forEach((refPoint, idx) => {
            let dotProduct = 0;
            let refNormSq = 0;
            for (let i = 0; i < p.normalizedObjectives.length; i++) {
                dotProduct += p.normalizedObjectives[i] * refPoint[i];
                refNormSq += refPoint[i] * refPoint[i];
            }
            
            if (refNormSq === 0) refNormSq = 0.0001;
            const projectionLength = dotProduct / Math.sqrt(refNormSq);
            
            let distSq = 0;
            for (let i = 0; i < p.normalizedObjectives.length; i++) {
                const projVector = (refPoint[i] / Math.sqrt(refNormSq)) * projectionLength;
                const d = p.normalizedObjectives[i] - projVector;
                distSq += d * d;
            }
            
            const dist = Math.sqrt(distSq);
            if (dist < minDistance) {
                minDistance = dist;
                bestRefPointIdx = idx;
            }
        });
        
        p.refPointIdx = bestRefPointIdx;
        p.refDistance = minDistance;
    });
}

function niching(lastFront, referencePoints, refPointCounts, numToSelect) {
    const selected = [];
    const frontByRef = Array(referencePoints.length).fill().map(() => []);
    lastFront.forEach(p => {
        frontByRef[p.refPointIdx].push(p);
    });
    
    while (selected.length < numToSelect) {
        let minCount = Infinity;
        let minRefIdxs = [];
        for (let i = 0; i < referencePoints.length; i++) {
            if (refPointCounts[i] < minCount) {
                minCount = refPointCounts[i];
                minRefIdxs = [i];
            } else if (refPointCounts[i] === minCount) {
                minRefIdxs.push(i);
            }
        }
        
        const chosenRefIdx = minRefIdxs[Math.floor(Math.random() * minRefIdxs.length)];
        
        if (frontByRef[chosenRefIdx].length > 0) {
            let chosenIndividual;
            if (refPointCounts[chosenRefIdx] === 0) {
                let minDist = Infinity;
                let bestIdx = -1;
                frontByRef[chosenRefIdx].forEach((p, idx) => {
                    if (p.refDistance < minDist) {
                        minDist = p.refDistance;
                        bestIdx = idx;
                    }
                });
                chosenIndividual = frontByRef[chosenRefIdx].splice(bestIdx, 1)[0];
            } else {
                const randIdx = Math.floor(Math.random() * frontByRef[chosenRefIdx].length);
                chosenIndividual = frontByRef[chosenRefIdx].splice(randIdx, 1)[0];
            }
            
            selected.push(chosenIndividual);
            refPointCounts[chosenRefIdx]++;
        } else {
            refPointCounts[chosenRefIdx] = Infinity;
            let allInfinity = true;
            for(let i=0; i<refPointCounts.length; i++) {
                if (refPointCounts[i] !== Infinity) allInfinity = false;
            }
            if (allInfinity) {
                const remaining = lastFront.filter(p => !selected.includes(p));
                selected.push(...remaining.slice(0, numToSelect - selected.length));
                break;
            }
        }
    }
    
    return selected;
}

// NSGA-III Main Loop
function runNSGA3(customers, depot, objectivesConfigs, populationSize = 50, generations = 50) {
    const numObjectives = objectivesConfigs.length;
    // For NSGA-III, reference points must match the dimensions.
    const divisions = numObjectives === 2 ? Math.max(10, populationSize) : Math.max(4, Math.floor(Math.pow(populationSize, 1/(numObjectives-1))));
    const referencePoints = generateReferencePoints(numObjectives, divisions);
    
    const maxAgents = Math.min(customers.length, 5); 
    const minAgents = Math.min(customers.length, 2);
    
    const clustersMap = {};
    for (let k = minAgents; k <= maxAgents; k++) {
        clustersMap[k] = dbscan(customers, k);
    }
    
    let population = [];
    for (let i = 0; i < populationSize; i++) {
        const perm = [...customers].sort(() => Math.random() - 0.5);
        const k = Math.floor(Math.random() * (maxAgents - minAgents + 1)) + minAgents;
        population.push({ permutation: perm, k: k });
    }
    
    population.forEach(ind => evaluateFitness(ind, clustersMap, depot, objectivesConfigs));
    
    for (let gen = 0; gen < generations; gen++) {
        // Tournament selection (NSGA-III randomly selects without crowding distance)
        const tournamentSelect = () => {
            const ind1 = population[Math.floor(Math.random() * population.length)];
            const ind2 = population[Math.floor(Math.random() * population.length)];
            return ind1.rank < ind2.rank ? ind1 : ind2;
        };

        const offspring = [];
        for (let i = 0; i < populationSize; i++) {
            const p1 = tournamentSelect();
            const p2 = tournamentSelect();

            let child = orderCrossover(p1, p2);
            if (Math.random() < 0.1) mutate(child, minAgents, maxAgents);
            offspring.push(child);
        }
        
        offspring.forEach(ind => evaluateFitness(ind, clustersMap, depot, objectivesConfigs));
        const combined = population.concat(offspring);
        const fronts = fastNonDominatedSort(combined);
        
        const idealPoint = findIdealPoint(fronts, numObjectives);
        const extremePoints = findExtremePoints(fronts, numObjectives);
        const intercepts = calculateIntercepts(extremePoints, idealPoint, numObjectives);
        
        population = [];
        let i = 0;
        
        while (i < fronts.length && population.length + fronts[i].length <= populationSize) {
            population.push(...fronts[i]);
            i++;
        }
        
        if (population.length < populationSize && i < fronts.length) {
            const lastFront = fronts[i];
            
            normalizeObjectives(population, idealPoint, intercepts);
            normalizeObjectives(lastFront, idealPoint, intercepts);
            
            associateToReferencePoints(population, referencePoints);
            associateToReferencePoints(lastFront, referencePoints);
            
            const refPointCounts = new Array(referencePoints.length).fill(0);
            population.forEach(p => {
                refPointCounts[p.refPointIdx]++;
            });
            
            const numToSelect = populationSize - population.length;
            const selectedFromLast = niching(lastFront, referencePoints, refPointCounts, numToSelect);
            
            population.push(...selectedFromLast);
        }
    }
    
    const paretoFront = fastNonDominatedSort(population)[0];
    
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

module.exports = { runNSGA3 };
