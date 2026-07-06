const fs = require('fs');
const readline = require('readline');

async function processLineByLine() {
  const fileStream = fs.createReadStream('c:/Users/ASUS/OneDrive/Desktop/NSGA2/solomon_dataset/RC2/RC206.csv');

  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let isFirstLine = true;
  const out = [];
  out.push('CustomerID,Latitude,Longitude,Type');

  for await (const line of rl) {
    if (isFirstLine) {
        isFirstLine = false;
        continue;
    }
    
    if (!line.trim()) continue;

    const parts = line.split(',');
    if (parts.length < 3) continue;

    const custNo = parts[0].trim();
    const lat = parts[1].trim(); // XCOORD -> Latitude
    const lng = parts[2].trim(); // YCOORD -> Longitude

    let type = 'Customer';
    let customerId = `C${custNo}`;

    if (custNo === '1') {
        type = 'Depot';
        customerId = 'DEPOT1';
    }

    out.push(`${customerId},${lat},${lng},${type}`);
  }

  fs.writeFileSync('c:/Users/ASUS/OneDrive/Desktop/NSGA2/backend/sample_data.csv', out.join('\n'));
  console.log('Successfully wrote sample_data.csv');
}

processLineByLine();
