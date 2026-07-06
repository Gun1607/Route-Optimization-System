const express = require('express');
const cors = require('cors');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const { runNSGA2 } = require('./nsga2');
const { runNSGA3 } = require('./nsga3');

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

app.post('/api/optimize', upload.single('file'), (req, res) => {
    let objectives = ['distance'];
    if (req.body.objectives) {
        try {
            objectives = JSON.parse(req.body.objectives);
        } catch (e) {
            objectives = req.body.objectives.split(',');
        }
    }
    
    if (objectives.length === 0) {
        objectives = ['distance'];
    }

    const customers = [];
    let depot = null;
    let rowCount = 0;

    if (!req.file) {
        return res.status(400).json({ error: 'No CSV file uploaded' });
    }

    fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (data) => {
            rowCount++;
            const cleanData = {};
            for (let key in data) {
                if (key) {
                    const cleanKey = key.trim().toUpperCase().replace(/\./g, '');
                    cleanData[cleanKey] = data[key] ? data[key].trim() : '';
                }
            }

            const lat = cleanData['LATITUDE'] || cleanData['LAT'] || cleanData['XCOORD'] || cleanData['X'];
            const lng = cleanData['LONGITUDE'] || cleanData['LNG'] || cleanData['YCOORD'] || cleanData['Y'];
            const custId = cleanData['CUSTOMERID'] || cleanData['CUSTNO'] || cleanData['ID'] || `C${rowCount}`;
            
            const readyTime = cleanData['READYTIME'] !== undefined ? parseFloat(cleanData['READYTIME']) : 0;
            const dueDate = cleanData['DUEDATE'] !== undefined ? parseFloat(cleanData['DUEDATE']) : 999999;
            const serviceTime = cleanData['SERVICETIME'] !== undefined ? parseFloat(cleanData['SERVICETIME']) : 0;
            
            let type = cleanData['TYPE'] || '';
            if (!type) {
                type = (rowCount === 1 || custId === '1') ? 'Depot' : 'Customer';
            }

            if (lat !== undefined && lat !== '' && lng !== undefined && lng !== '') {
                const entry = {
                    CustomerID: type.toLowerCase() === 'depot' ? (custId === '1' ? 'DEPOT1' : custId) : custId,
                    Latitude: parseFloat(lat),
                    Longitude: parseFloat(lng),
                    ReadyTime: readyTime,
                    DueDate: dueDate,
                    ServiceTime: serviceTime,
                    Type: type
                };

                if (type.toLowerCase() === 'depot') {
                    depot = entry;
                } else {
                    customers.push(entry);
                }
            }
        })
        .on('end', () => {
            fs.unlinkSync(req.file.path); // clean up
            
            if (customers.length < 2) {
                return res.status(400).json({ error: 'Not enough valid customers in CSV' });
            }

            // Scale coordinates to fit inside Uttar Pradesh (Prayagraj region for realistic delivery distances)
            const UP_MIN_LAT = 25.3000;
            const UP_MAX_LAT = 25.6000;
            const UP_MIN_LNG = 81.7000;
            const UP_MAX_LNG = 82.0000;

            const allPoints = [depot, ...customers].filter(p => p);
            if (allPoints.length > 0) {
                let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                allPoints.forEach(p => {
                    if (p.Latitude < minX) minX = p.Latitude;
                    if (p.Latitude > maxX) maxX = p.Latitude;
                    if (p.Longitude < minY) minY = p.Longitude;
                    if (p.Longitude > maxY) maxY = p.Longitude;
                });

                const rangeX = (maxX - minX) || 1;
                const rangeY = (maxY - minY) || 1;

                allPoints.forEach(p => {
                    p.Latitude = UP_MIN_LAT + ((p.Latitude - minX) / rangeX) * (UP_MAX_LAT - UP_MIN_LAT);
                    p.Longitude = UP_MIN_LNG + ((p.Longitude - minY) / rangeY) * (UP_MAX_LNG - UP_MIN_LNG);
                });
            }

            try {
                // Swapped to NSGA-III for improved Many-Objective performance
                const paretoFront = runNSGA3(customers, depot, objectives, 100, 50); 
                
                res.json({
                    success: true,
                    paretoFront: paretoFront.map(sol => ({
                        objectives: sol.objectives,
                        fitnessDetails: sol.fitnessDetails,
                        routes: sol.routes
                    }))
                });
            } catch (err) {
                console.error(err);
                res.status(500).json({ error: 'Optimization failed' });
            }
        });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Backend server running on http://localhost:${PORT}`));
