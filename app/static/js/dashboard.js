let playbackIndex = 0;
let isPlaying = false;
let playbackSpeed = 1.0;
let playbackTimer = null;
let playbackData = null;
let playbackStartTime = null;
let playbackStartLapTime = 0;
let isLoadingTelemetry = false;
let telemetryRequestId = 0;
let comparisonRequestId = 0;
let renderQueue = Promise.resolve();
const circuitHoverHandlers = new WeakMap();

function enqueueRender(task) {
    const result = renderQueue.then(task);
    renderQueue = result.catch(() => {});
    return result;
}

async function checkBackened() {
    const status = document.getElementById('backend-status');

    try {
        const response = await fetch('/api/health');

        if(!response.ok) {
            throw new Error("Backend request failed");
        }

        const data = await response.json();
        status.textContent = data.message;
    } catch (error) {
        status.textContent = "Backend connection failed";
        console.error(error);
    }
}

async function loadFastestlaps()
{
    const status = document.getElementById('chart-status');

    try {
        const response = await fetch('/api/fastest-laps');
        if (!response.ok) {
            throw new Error("Failed to retrieve race data");
        }

        const data = await response.json();

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error("No lap data available");
        }

        const drivers = data.map(item => item.driver);
        const lapTimes = data.map(item => item.lap_time);
        const fastestTime = Math.min(...lapTimes);
        const gaps = lapTimes.map(time => time - fastestTime);

        const trace = {
            x: drivers,
            y: gaps,
            type: 'bar',

            marker: {
                color: "e10600"
            },

            customdata: lapTimes,

            hovertemplate:
            "Driver: %{x}<br>" +
            "Lap Time: %{customdata:.3f} seconds<br>" +
            "Gap: +%{y:.3f}s" +
            "<extra></extra>"
        };

        const layout = {
            title: {
                text: '2025 Belgium Grand Prix'
            },
            paper_bgcolor: '1b1d25',
            plot_bgcolor: '1b1d25',
            font: {
                color: 'ffffff'
            },
            xaxis: {
                title: {
                    text: 'Driver'
                }
            },
            yaxis: {
                title: {
                    text: 'Gap to Fastest Lap (seconds)'
                }
            },
            margin: {
                t: 60,
                b: 60,
                l: 65,
                r: 25
            }
        };

        await Plotly.newPlot("fastest-lap-chart", [trace], layout, {responsive: true});

        status.textContent = `${data.length} driver(s) loaded successfully`;
    } catch (error) {
        status.textContent = error.message;
        console.error(error);

    }

}


async function loadDriverTelemetry(driver) {
    const status = document.getElementById('speed-chart-status');

    pausePlayback();
    isLoadingTelemetry = true;

    const requestID = ++telemetryRequestId;

    try {
        const response = await fetch(`/api/telemetry/${driver}`);

        if (!response.ok) {
            throw new Error("Failed to retrieve telemetry data");
        }

        const data = await response.json();

        // Reject outdated requests
        if (requestID !== telemetryRequestId) {
            return;
        }

        // Speed chart
        const trace = {
            x: data.distance,
            y: data.speed,
            type: 'scatter',
            mode: 'lines',
            name: driver,
        };

        const layout = {
            title: {
                text: `Driver Speed Telemetry - ${driver}`,
            },
            xaxis: {
                title: {
                    text: 'Distance (m)'
                }
            },
            yaxis: {
                title: {
                    text: 'Speed (km/h)'
                }
            },
            font: {
                color: '#ffffff'
            },
            paper_bgcolor: '#1a1c24',
            plot_bgcolor: '#1a1c24',
        };

        // Throttle chart
        const throttleTrace = {
            x: data.distance,
            y: data.throttle,
            type: 'scatter',
            mode: 'lines',
            name: 'Throttle',
            line: {
                color: 'green'
            }
        };

        const throttleLayout = {
            title: {
                text: `Driver Throttle Telemetry - ${driver}`,
            },
            xaxis: {
                title: {
                    text: 'Distance (m)'
                }
            },
            yaxis: {
                title: {
                    text: 'Throttle (%)',
                },
                range: [0, 100]
            },
            font: {
                color: '#ffffff'
            },
            paper_bgcolor: '#1a1c24',
            plot_bgcolor: '#1a1c24',
        };

        // Brake chart
        const brakeTrace = {
            x: data.distance,
            y: data.brake,
            type: 'scatter',
            mode: 'lines',
            name: 'Brake',
            line: {
                color: 'red',
                shape: 'hvh'
            }
        };

        const brakeLayout = {
            title: {
                text: `Driver Brake Telemetry - ${driver}`,
            },
            xaxis: {
                title: {
                    text: 'Distance (m)'
                }
            },
            yaxis: {
                title: {
                    text: 'Brake Status',
                },
                tickvals: [0, 1],
                ticktext: ['Off', 'On'],
                range: [-0.1, 1.1]
            },
            font: {
                color: '#ffffff'
            },
            paper_bgcolor: '#1a1c24',
            plot_bgcolor: '#1a1c24',
        };

        // Gear chart
        const gearTrace = {
            x: data.distance,
            y: data.gear,
            type: 'scatter',
            mode: 'lines',
            name: 'Gear',
            line: {
                color: 'orange',
                shape: 'hv'
            }
        };

        const gearLayout = {
            title: {
                text: `Driver Gear Telemetry - ${driver}`,
            },
            xaxis: {
                title: {
                    text: 'Distance (m)'
                }
            },
            yaxis: {
                title: {
                    text: 'Gear'
                },
                range: [0, 9],
                dtick: 1
            },
            font: {
                color: '#ffffff'
            },
            paper_bgcolor: '#1a1c24',
            plot_bgcolor: '#1a1c24',
        };
         await enqueueRender(async () => {
             if (requestID !== telemetryRequestId) {
               return;
          }   
        // Render gear chart
        await Plotly.newPlot(
            'driver-gear-chart',
            [gearTrace],
            gearLayout,
            { responsive: true }
        );

      

        if (requestID !== telemetryRequestId) {
            return;
        }

        // Render speed chart
        await Plotly.newPlot(
            'driver-speed-chart',
            [trace],
            layout,
            { responsive: true }
        );

        if (requestID !== telemetryRequestId) {
            return;
        }

        // Render throttle chart
        await Plotly.newPlot(
            'driver-throttle-chart',
            [throttleTrace],
            throttleLayout,
            { responsive: true }
        );

        if (requestID !== telemetryRequestId) {
            return;
        }

        // Render brake chart
        await Plotly.newPlot(
            'driver-brake-chart',
            [brakeTrace],
            brakeLayout,
            { responsive: true }
        );

        if (requestID !== telemetryRequestId) {
            return;
        }

        // Render circuit map
        await renderCircuitMap(data);

        if (requestID !== telemetryRequestId) {
            return;
        }

        // Initialize playback
        playbackData = data;
        playbackIndex = 0;

        const progressSlider = document.getElementById('lap-progress');

        progressSlider.max = data.distance.length - 1;
        progressSlider.value = 0;

        updateCarPosition(playbackIndex);

        // Synchronize telemetry charts with circuit map
        synchronizeCircuitMap(data, [
            'driver-speed-chart',
            'driver-throttle-chart',
            'driver-brake-chart',
            'driver-gear-chart'
        ]);

        // Update status only after initialization
        status.textContent = `Telemetry data for ${driver} loaded successfully`;

        console.log('Playback data loaded', playbackData);
    });

    } catch (error) {

        // Ignore errors from outdated requests
        if (requestID !== telemetryRequestId) {
            return;
        }

        status.textContent = error.message;
        console.error(error);

    } finally {

        // Only the latest request can reset the loading state
        if (requestID === telemetryRequestId) {
            isLoadingTelemetry = false;
        }
    }
}

 const driverSelect = document.getElementById('driver-select');
    driverSelect.addEventListener('change', async (event) => {
        const selectedDriver = event.target.value;
        comparisonRequestId++; // Increment comparison request ID to invalidate any ongoing comparisons
       const loadingPromise = loadDriverTelemetry(selectedDriver);
       const requestID = telemetryRequestId;
        await loadingPromise;
       if (requestID !== telemetryRequestId || !playbackData || !playbackData.driver || playbackData.driver !== selectedDriver) {
        return;
         }
        await updateComparison();
    });

    function interpolateTime(distance, distances, times) {
    for (let i = 0; i < distances.length - 1; i++) {

        const d1 = distances[i];
        const d2 = distances[i + 1];

        if (distance >= d1 && distance <= d2 && d2 > d1) {

            const t1 = times[i];
            const t2 = times[i + 1];

            const ratio = (distance - d1) / (d2 - d1);

            return t1 + ratio * (t2 - t1);
        }
    }

    return null;
}

    function calculateDelta(data1, data2) {

    const distances = [];
    const delta = [];

    const startDistance = Math.max(
        data1.distance[0],
        data2.distance[0]
    );

    const maxDistance = Math.min(
        data1.distance[data1.distance.length - 1],
        data2.distance[data2.distance.length - 1]
    );

    for (let d = startDistance; d <= maxDistance; d += 10) {

        const time1 = interpolateTime(
            d, data1.distance, data1.time
        );

        const time2 = interpolateTime(
            d, data2.distance, data2.time
        );

        if (time1 !== null && time2 !== null) {
            distances.push(d);
            delta.push(time2 - time1);
        }
    }

    return {
        distance: distances,
        delta: delta
    };
}
 const compareDriverSelect = document.getElementById('compare-driver-select');
 async function compareDriverTelemetry(driver1, driver2, requestID) {
    try {
        const [response1, response2] = await Promise.all([
            fetch(`/api/telemetry/${driver1}`),
            fetch(`/api/telemetry/${driver2}`)
        ]);
        if (!response1.ok || !response2.ok) {
            throw new Error("Failed to retrieve telemetry data for one or both drivers");
        }

        const [data1, data2] = await Promise.all([
            response1.json(),
            response2.json()
        ]);

        if (requestID !== comparisonRequestId) {
            console.log("Outdated comparison request, ignoring results");
            return;
        }

        console.log("Comparison Driver 1:", data1);
        console.log("Comparison Driver 2:", data2);
        const deltaData = calculateDelta(data1, data2);
       

        const deltaTrace = {
            x: deltaData.distance,
            y: deltaData.delta,
            type: 'scatter',
            mode: 'lines',
            name: `${driver2} vs ${driver1}`,
            line: {
                color: '#a855f7',
                width: 2
            }
        };

        const deltaLayout = {
          title: {
                text: `Lap Time Delta - ${driver1} vs ${driver2}`
            },
            xaxis: {
                title: {
                    text: 'Distance (m)'
                }
            },
            yaxis: {
                title: {
                    text: 'Time Delta (s)'
                },
                zeroline: true,
                zerolinecolor: '#ffffff',
                zerolinewidth: 2
            },
            font: {
                color: '#ffffff'
            },
            paper_bgcolor: '#1a1c24',
            plot_bgcolor: '#1a1c24',
            hovermode: 'x unified'
        };

        const speedTrace1 = {
            x: data1.distance,
            y: data1.speed,
            type: 'scatter',
            mode: 'lines',
            line: {
                color: 'blue'
            },
            name: driver1,
        };
        const speedTrace2 = {
            x: data2.distance,
            y: data2.speed,
            type: 'scatter',
            mode: 'lines',
            line: {
                color: 'red'
            },
            name: driver2,
        };

        const comparisonLayout = {
            title: {
                text: `Speed Comparison - (dynamic)`,
            },
            xaxis: {
                title: {
                    text: 'Distance (m)'
                },
            },

            yaxis: {
                title:{
                    text: `Speed (km/h)`
                }
            },
            font: {
                color: `#ffffff`
            },
            plot_bgcolor: `#1a1c24`,
            paper_bgcolor: `#1a1c24`,

            showlegend: true,
            hovermode: `x unified`
       };

	await enqueueRender(async () => {
		if (requestID !== comparisonRequestId) {
			return;
		}


       await Plotly.newPlot('driver-delta-chart', [deltaTrace], deltaLayout, {responsive: true});
       if (requestID !== comparisonRequestId) {
           console.log("Outdated comparison request, ignoring delta chart");
           return;
       }
       await Plotly.newPlot('driver-comparison-chart', [speedTrace1, speedTrace2], comparisonLayout, {responsive: true});
       if (requestID !== comparisonRequestId) {
           console.log("Outdated comparison request, ignoring speed comparison chart");
           return;
       }
        synchronizeCharts(
    'driver-comparison-chart',
    'driver-delta-chart'
);

       synchronizeCircuitMap(data1, [
    'driver-comparison-chart',
    'driver-delta-chart'
]);

	});

    } catch (error) {
        if (requestID !== comparisonRequestId) {
            return;
        }
        console.error(error);
    }
}

    async function renderCircuitMap(data) {

    const trackTrace = {
        x: data.x,
        y: data.y,
        marker: {
            color: data.speed,
            size: 5,
            showscale: true,
            colorscale: 'Turbo',
            colorbar: {
                title: {
                    text: 'Speed (km/h)'
                }
            }
            },
        type: 'scatter',
        mode: 'markers',
        name: 'Circuit'
    };

    const carTrace = {
        x: [data.x[0]],
        y: [data.y[0]],
        marker: {
            color: 'cyan',
            size: 12,
        },
        type: 'scatter',
        mode: 'markers',
        name: 'Car Position'


    }


    const trackLayout = {
        title: {
            text: `Circuit Map - ${data.driver}`
        },

        xaxis: {
            visible: false
        },

        yaxis: {
            visible: false,
            scaleanchor: 'x',
            scaleratio: 1
        },

        font: {
            color: '#ffffff'
        },

        plot_bgcolor: '#1a1c24',
        paper_bgcolor: '#1a1c24',

        showlegend: false,
        height: 500,

        margin: {
            l: 20,
            r: 20,
            t: 50,
            b: 20
        }
    };

    await Plotly.newPlot(
        'circuit-map-chart',
        [trackTrace, carTrace],
        trackLayout,
        { responsive: true }
    );
}

 function synchronizeCircuitMap(data, chartIds) {
    const circuitMap = document.getElementById('circuit-map-chart');


    chartIds.forEach((chartId) => {
        const chart = document.getElementById(chartId);
            if (!chart || typeof chart.on !== 'function') {
                console.warn(`Chart with ID ${chartId} not found.`);
                return;
            }

            const previousHandler = circuitHoverHandlers.get(chart);
            if (previousHandler) {
                chart.removeListener('plotly_hover', previousHandler);
            }
        

        const hoverHandler = (event) => {
            if (isPlaying) {
                return;
            }
            const hoveredDistance = event.points[0].x;
            const index = findClosestIndex(data.distance, hoveredDistance);
            console.log({
    hoveredDistance: hoveredDistance,
    closestDistance: data.distance[index],
    index: index
});

            console.count(`Hover event: ${chartId}`);
            const carX = data.x[index];
            const carY = data.y[index];

            Plotly.restyle(
                circuitMap,
                {
                    x: [[carX]],
                    y: [[carY]]
                },
                [1]
            );
        };
        chart.on('plotly_hover', hoverHandler);
        circuitHoverHandlers.set(chart, hoverHandler);
    });
}

 
    function synchronizeCharts(chartId1, chartId2) {

    const chart1 = document.getElementById(chartId1);
    const chart2 = document.getElementById(chartId2);


    chart1.removeAllListeners('plotly_relayout');
    chart2.removeAllListeners('plotly_relayout');

    chart1.removeAllListeners('plotly_unhover');
    chart2.removeAllListeners('plotly_unhover');

    let syncing = false;

    async function syncRange(event, targetChart) {

        if (syncing) {
            return;
        }

        if (event['xaxis.autorange'] === true) {

    syncing = true;

    try {
        await Plotly.relayout(targetChart, {
            'xaxis.autorange': true
        });
    } finally {
        syncing = false;
    }

    return;
}

        if (
            event['xaxis.range[0]'] !== undefined &&
            event['xaxis.range[1]'] !== undefined
        ) {

            syncing = true;

            try {
                await Plotly.relayout(targetChart, {
                    'xaxis.range': [
                        event['xaxis.range[0]'],
                        event['xaxis.range[1]']
                    ]
                });
            } finally {
                syncing = false;
            }
        }
    }

    chart1.on('plotly_relayout', async (event) => {
        await syncRange(event, chart2);
    });

    chart2.on('plotly_relayout', async (event) => {
        await syncRange(event, chart1);
    });

    let syncingHover = false;

function syncHover(event, targetChart) {

    if (syncingHover || !event.points?.length) {
        return;
    }

    syncingHover = true;

    try {
        const distance = event.points[0].x;

        Plotly.Fx.hover(targetChart, {
            xval: distance
        });

    } finally {
        syncingHover = false;
    }
}

chart1.on('plotly_hover', (event) => {
    syncHover(event, chart2);
});

chart2.on('plotly_hover', (event) => {
    syncHover(event, chart1);
});


chart1.on('plotly_unhover', () => {
    Plotly.Fx.unhover(chart2);
});

chart2.on('plotly_unhover', () => {
    Plotly.Fx.unhover(chart1);
});


}



async function updateComparison() {

    const requestID = ++comparisonRequestId;
    const driver1 = driverSelect.value;
    const driver2 = compareDriverSelect.value;

    if (!driver2) {
        await enqueueRender(async() => {
            if (requestID !== comparisonRequestId) {
                return;
            }
        Plotly.purge('driver-comparison-chart');
        Plotly.purge('driver-delta-chart');
            });
        return;
    }

    await compareDriverTelemetry(driver1, driver2, requestID);
}

compareDriverSelect.addEventListener('change', async () => {
    await updateComparison();
});

function findClosestIndex(distances, targetDistance) {
    let closetIndex = 0;
    let minDifference = Infinity;

    for (let i = 0; i < distances.length; i++){
        const difference = Math.abs(distances[i] - targetDistance);
        if (difference < minDifference){
            minDifference = difference;
            closetIndex = i;
}
    }
 return closetIndex;


}

function initializePlaybackControls() {
    const playButton = document.getElementById('play-button');
    const pauseButton = document.getElementById('pause-button');
    const resetButton = document.getElementById('reset-button');
    const speedSelector = document.getElementById('playback-speed');
    const progressSlider = document.getElementById('lap-progress');

    progressSlider.addEventListener('input', seekPlayback);
    speedSelector.addEventListener('change', changePlaybackSpeed);
    console.log("Speed listener registered");
    playButton.addEventListener('click', startPlayback);
    pauseButton.addEventListener('click', pausePlayback);
    resetButton.addEventListener('click', resetPlayback);
}

function startPlayback() {
        if (!isPlaying && playbackData && !isLoadingTelemetry) {
		if (playbackIndex >= playbackData.time.length - 1) {
			playbackIndex = 0;
		}
            isPlaying = true;
            playbackStartTime = performance.now();
            playbackStartLapTime = playbackData.time[playbackIndex];
            console.log('Playback started');
            playbackStep();

        }
    }

    function changePlaybackSpeed(event) {
        playbackSpeed = parseFloat(event.target.value);
        if (isPlaying) {
            pausePlayback();
            startPlayback();

            
        }
        console.log(`Playback speed changed to ${playbackSpeed}x`);
    }

function pausePlayback() {
        if (isPlaying) {
            isPlaying = false;
            console.log('Playback paused');
            clearTimeout(playbackTimer);
            playbackTimer = null;
        }
    }

function resetPlayback() {
        playbackIndex = 0;
        isPlaying = false;
        clearTimeout(playbackTimer);
        playbackTimer = null;
        if (!playbackData) {
            console.warn('No playback data available to reset.');
            return;
        }
        updateCarPosition(playbackIndex);
        console.log('Playback reset');
    }

function updateCarPosition(index) {
    const circuitMap = document.getElementById('circuit-map-chart');
    const progressSlider = document.getElementById('lap-progress');
    progressSlider.value = index;

    const carX = playbackData.x[index];
    const carY = playbackData.y[index];

    Plotly.restyle(
        circuitMap,
        { x: [[carX]], y: [[carY]] },
        [1]
    );
    updateLiveTelemetry(index);
}

function seekPlayback(event) {
    if (!playbackData || isLoadingTelemetry) {
        return;
    }
        const wasPlaying = isPlaying;
        pausePlayback();
        playbackIndex = parseInt(event.target.value);
        updateCarPosition(playbackIndex);
        if (wasPlaying && playbackIndex < playbackData.time.length - 1) {
            startPlayback();
        }
        console.log(`Playback seeked to index ${playbackIndex}`);
}

function updateLiveTelemetry(index) {
    if (!playbackData) {
        return;
    }

    const speed = playbackData.speed[index];
    const throttle = playbackData.throttle[index];
    const brake = playbackData.brake[index];
    const gear = playbackData.gear[index];

    document.getElementById('live-speed').textContent = speed.toFixed(0);
    document.getElementById('live-throttle').textContent = throttle.toFixed(0);
    document.getElementById('live-brake').textContent = brake ? 'ON' : 'OFF';
    document.getElementById('live-gear').textContent = gear;
}

function calculatePlaybackDelay(index) {
    if (!playbackData){
        return 0;
    }
if (index >= playbackData.time.length - 1) {
        return 0;
    }
    
    const nextTime = playbackData.time[index + 1];
    const targetElapsedTime = ((nextTime - playbackStartLapTime) * 1000) / playbackSpeed;
    const actualElapsedTime = performance.now() - playbackStartTime;
    const delay = targetElapsedTime - actualElapsedTime;
    return Math.max(0, delay);
}
function playbackStep() {
    if (!playbackData || !isPlaying) {
        return;
    }

    if (playbackIndex >= playbackData.time.length) {
        isPlaying = false;
        playbackTimer = null;
        console.log("Playback finished");
        return;
    }

    updateCarPosition(playbackIndex);

    if (playbackIndex === playbackData.time.length - 1) {
        isPlaying = false;
        playbackTimer = null;

        const totalPlaybackTime =
            (performance.now() - playbackStartTime) / 1000;

        console.log("Playback finished");

        console.log(
            `Actual playback time: ${totalPlaybackTime.toFixed(3)} seconds`
        );

        return;
    }

    const delay = calculatePlaybackDelay(playbackIndex);

    playbackTimer = setTimeout(() => {
        playbackIndex++;
        playbackStep();
    }, delay);
}

loadFastestlaps();

checkBackened();

loadDriverTelemetry(driverSelect.value);

updateComparison();

initializePlaybackControls()
