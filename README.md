# 🚚 Routing Optimization System (MOVRPTW)

A premium, full-stack web application designed to solve the **Multi-Objective Vehicle Routing Problem with Time Windows (MOVRPTW)**. This dashboard leverages advanced artificial intelligence algorithms to help logistics managers find the perfect balance between conflicting business goals—such as minimizing distance, time, workload, and fleet size—while strictly adhering to real-world customer deadlines.

---

## ✨ Key Features

- **Advanced Optimization Engines:** 
  - **NSGA-III:** Utilizes a mathematically advanced Reference-Point-based genetic algorithm. It ensures perfect population diversity and well-spread Pareto Fronts when optimizing for 3 or 4 simultaneous objectives.
  - **NSGA-II:** Included as a robust fallback for 2-objective optimization scenarios.
- **Spatio-Temporal Clustering:** The pre-processing engine uses custom DBSCAN/K-Means logic to cluster customers based on *both* physical distance (Haversine formula) and temporal differences (Time Windows).
- **Strict Time Windows Enforcement:** The route simulation physically tracks travel time, pauses for early arrivals, adds service times, and applies catastrophic penalties for missing deadlines. Only 100% compliant routes survive the evolutionary process.
- **Interactive 3D & 2D Visualization:** Seamlessly toggle between a real-world map view (Leaflet) and a 3D/2D Interactive Pareto Graph (Plotly.js). Clicking a trade-off solution on the graph instantly draws the corresponding route on the map!
- **Solomon Dataset Support:** Built to automatically parse and mathematically scale the industry-standard Solomon VRP benchmark datasets (e.g., C101, RC201).
- **Premium UI/UX:** Built with a stunning dark-mode aesthetic, utilizing glassmorphism, modern typography, and smooth micro-animations.

---

## 🛠️ Technology Stack

**Frontend:**
- **React.js (v19) & Vite:** For building a blazing fast, component-driven user interface.
- **Leaflet & React-Leaflet:** For rendering the physical geographic map and routing paths.
- **Plotly.js & React-Plotly.js:** For rendering interactive 2D and 3D scatter plots of the Pareto Front.
- **Lucide React:** For modern iconography.
- **Vanilla CSS:** Custom-built glassmorphism and modern dark-theme styling.

**Backend:**
- **Node.js & Express.js:** RESTful API server to handle optimization requests.
- **Multer:** Middleware for handling multipart/form-data (CSV dataset uploads).
- **CSV-Parser:** Fast and reliable CSV parsing for processing Solomon datasets.

**Algorithms Implementation:**
- **Evolutionary Algorithms:** NSGA-III and NSGA-II implemented from scratch in Node.js.
- **Genetic Operators:** Order Crossover (OX1), Swap Mutation, Tournament Selection.
- **Clustering:** Spatio-Temporal Clustering for intelligent initial population generation.

---

## 📂 Project Architecture

```text
NSGA2/
├── backend/
│   ├── clustering.js    # Spatio-Temporal distance calculations & clustering
│   ├── nsga2.js         # Original NSGA-II implementation (2 objectives)
│   ├── nsga3.js         # Advanced NSGA-III Engine (3+ objectives)
│   ├── server.js        # Express API, CSV parsing, coordinate scaling
│   └── package.json     # Backend dependencies
├── frontend/
│   ├── src/
│   │   ├── App.jsx                   # Main Dashboard UI & Tab Logic
│   │   ├── components/
│   │   │   ├── MapVisualization.jsx  # Leaflet Map renderer
│   │   │   ├── ParetoGraph.jsx       # Plotly 2D/3D Scatter Graph
│   │   │   └── SolutionList.jsx      # Agent Route Text Breakdown
│   │   └── index.css                 # Premium Dark Mode Styles
│   ├── vite.config.js                # Vite configuration
│   └── package.json                  # Frontend dependencies
├── solomon_dataset/                  # Benchmark datasets (e.g., RC201.csv)
├── test_run.js                       # CLI test script for algorithms
└── README.md
```

---

## 📦 Prerequisites & Installation

To run this project locally, ensure you have **Node.js** (v18 or higher recommended) and **npm** installed on your machine.

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd NSGA2
```

### 2. Backend Setup
The backend requires Express for the API server, multer for handling file uploads, and csv-parser for reading the datasets.

```bash
# Navigate to the backend directory
cd backend

# Install all backend dependencies automatically
npm install

# (Optional) If you want to install them manually:
# npm install express cors multer csv-parser

# Start the backend server
node server.js
```
*The backend server will start running on `http://localhost:3000`.*

### 3. Frontend Setup
The frontend uses Vite for rapid development and requires libraries for mapping, graphing, and HTTP requests. Open a **new terminal window** and run:

```bash
# Navigate to the frontend directory
cd frontend

# Install all frontend dependencies automatically
npm install

# (Optional) If you want to install them manually:
# npm install axios leaflet lucide-react plotly.js-dist-min react react-dom react-leaflet react-plotly.js

# Start the frontend dashboard
npm run dev
```
*The frontend will start running on `http://localhost:5173`. Open this link in your browser.*

---

## 📖 How to Use the Dashboard

1. **Launch the App:** Open `http://localhost:5173` in your web browser.
2. **Upload Dataset:** Click the upload area to select a Solomon-format CSV dataset (e.g., `RC201.csv` from the `solomon_dataset` folder).
3. **Configure Optimization:**
   - **Population Size:** Determines how many route combinations are tested per generation (e.g., 50-100).
   - **Generations:** The number of evolutionary cycles the algorithm will run (e.g., 100-250).
   - **Select Objectives:** Check between 2 to 4 objectives:
     - *Minimize Distance* (Total travel distance)
     - *Minimize Time* (Total time including wait times)
     - *Minimize Agents* (Number of vehicles used)
     - *Minimize Workload Imbalance* (Ensure agents have fair workloads)
4. **Run Optimization:** Click the **"Run Optimization"** button. The frontend will communicate with the backend, process the data, and return a set of optimal solutions (The Pareto Front).
5. **Explore Results:**
   - **Graph View:** Rotate and inspect the 3D Pareto Front. Click on any scatter plot point to select a specific trade-off solution.
   - **Map View:** See the physical geographical routes of the currently selected solution drawn over a real-world map.
   - **Routes Breakdown:** Scroll down to see text-based breakdowns of exactly which customers each agent visits and the total metrics.

---

## 🔬 Scientific Benchmark Datasets
This application is specifically calibrated to work with the **Solomon VRPTW Benchmark** datasets. These datasets include customer coordinates, demands, ready times, due dates, and service times. The backend automatically scales abstract Solomon coordinates to real-world latitude/longitude (centered around a designated city for realistic Map visualizations).
