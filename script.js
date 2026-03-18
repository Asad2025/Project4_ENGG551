const map = L.map("map").setView([51.0447, -114.0719], 10.5);
map.createPane("trafficPane");
map.getPane("trafficPane").style.zIndex = 450;

const osmBase = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const MAPBOX_ACCESS_TOKEN = "YOUR_TOKEN_HERE";
const MAPBOX_STYLE_URL = "https://api.mapbox.com/styles/v1/asadaslan24/cmmpf9crf000c01sv4egg6ec0?access_token=" + MAPBOX_ACCESS_TOKEN;
const TRAFFIC_LAYER_ID = "traffic-incidents-archive-201-1qxton";

const trafficIncidentsLayer = L.mapboxGL({
  accessToken: MAPBOX_ACCESS_TOKEN,
  style: MAPBOX_STYLE_URL,
  interactive: true,
  pane: "trafficPane"
});

let markerCluster = L.markerClusterGroup({
  spiderfyOnMaxZoom: true,
  showCoverageOnHover: false,
  zoomToBoundsOnClick: true,
  maxClusterRadius: 40
});

map.addLayer(markerCluster);

const baseURL = "https://data.calgary.ca/resource/c2es-76ed.json";

function formatDate(dateString) {
  if (!dateString) return "N/A";
  return new Date(dateString).toLocaleDateString();
}

function clearMarkers() {
  markerCluster.clearLayers();
}

function displayPermits(data) {
  clearMarkers();

  let validPermitCount = 0;

  data.forEach((permit) => {
    if (permit.latitude && permit.longitude) {
      const lat = parseFloat(permit.latitude);
      const lng = parseFloat(permit.longitude);

      if (!isNaN(lat) && !isNaN(lng)) {
        const marker = L.marker([lat, lng]).bindPopup(
          "<b>Issued Date:</b> " + formatDate(permit.issueddate) + "<br>" +
          "<b>Work Class Group:</b> " + (permit.workclassgroup || "N/A") + "<br>" +
          "<b>Contractor Name:</b> " + (permit.contractorname || "N/A") + "<br>" +
          "<b>Community Name:</b> " + (permit.communityname || "N/A") + "<br>" +
          "<b>Original Address:</b> " + (permit.originaladdress || "N/A")
        );

        markerCluster.addLayer(marker);
        validPermitCount++;
      }
    }
  });

  document.getElementById("resultCount").textContent =
    "Permits displayed: " + validPermitCount;
}

function buildApiURL(startDate, endDate) {
  let query = `${baseURL}?$limit=500`;

  if (startDate && endDate) {
    query += `&$where=issueddate between '${startDate}T00:00:00' and '${endDate}T23:59:59'`;
  }

  return query;
}

function loadPermits() {
  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;

  const apiURL = buildApiURL(startDate, endDate);

  fetch(apiURL)
    .then((response) => response.json())
    .then((data) => {
      displayPermits(data);
    })
    .catch((error) => {
      console.error("Error fetching data:", error);
      document.getElementById("resultCount").textContent =
        "Error loading permit data.";
    });
}

document.getElementById("filterBtn").addEventListener("click", function () {
  loadPermits();
});

document.getElementById("resetBtn").addEventListener("click", function () {
  document.getElementById("startDate").value = "";
  document.getElementById("endDate").value = "";
  loadPermits();
});

const overlayMaps = {
  "Building Permits": markerCluster,
  "Traffic Incidents (Mapbox)": trafficIncidentsLayer
};

L.control.layers(
  { "OpenStreetMap": osmBase },
  overlayMaps,
  { collapsed: false }
).addTo(map);

trafficIncidentsLayer.addTo(map);
console.log("Using style:", MAPBOX_STYLE_URL);
setTimeout(function () {
  const container = trafficIncidentsLayer.getContainer && trafficIncidentsLayer.getContainer();
  if (container) {
    container.style.zIndex = "450";
  }
}, 500);

trafficIncidentsLayer.on("load", function () {
  const mbMap = trafficIncidentsLayer.getMapboxMap();

  mbMap.on("mousemove", function (e) {
    const features = mbMap.queryRenderedFeatures(
      [
        [e.point.x - 6, e.point.y - 6],
        [e.point.x + 6, e.point.y + 6]
      ],
      { layers: [TRAFFIC_LAYER_ID] }
    );

    mbMap.getCanvas().style.cursor = features.length ? "pointer" : "";
  });

  mbMap.on("click", function (e) {
    const features = mbMap.queryRenderedFeatures(
      [
        [e.point.x - 8, e.point.y - 8],
        [e.point.x + 8, e.point.y + 8]
      ],
      { layers: [TRAFFIC_LAYER_ID] }
    );

    if (!features.length) return;

    const props = features[0].properties || {};
    console.log(props);

    let popupContent = "<b>Traffic Incident</b><br><hr>";

    Object.entries(props).forEach(([key, value]) => {
      popupContent += `<b>${key}</b>: ${value}<br>`;
    });

    new mapboxgl.Popup()
      .setLngLat(e.lngLat)
      .setHTML(popupContent)
      .addTo(mbMap);
  });
});

loadPermits();