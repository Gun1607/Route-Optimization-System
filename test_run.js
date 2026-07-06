const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');

async function test() {
    const form = new FormData();
    form.append('file', fs.createReadStream('./backend/sample_data.csv'));
    form.append('objectives', JSON.stringify(['distance', 'agents', 'balance']));

    try {
        const response = await axios.post('http://localhost:3000/api/optimize', form, {
            headers: form.getHeaders(),
        });
        console.log('Success:', response.data.success);
        console.log('Pareto Front Count:', response.data.paretoFront.length);
        if (response.data.paretoFront.length > 0) {
            console.log('Sample Solution Fitness:', response.data.paretoFront[0].fitnessDetails);
            const r = response.data.paretoFront[0].routes;
            console.log(`Routes Count: ${r.length}`);
            if (r.length > 0) {
                 console.log(`Route 1 Start: ${r[0][0].CustomerID}, End: ${r[0][r[0].length-1].CustomerID}`);
            }
        }
    } catch (err) {
        console.error('Error:', err.response ? err.response.data : err.message);
    }
}

test();
