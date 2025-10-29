let video = document.getElementById("video");
let overlay = document.getElementById("overlay");
let ctx = overlay.getContext("2d");

// -------- Tab Switching --------
function openTab(tabId, btn) {
  document.querySelectorAll(".tab-content").forEach(tab => tab.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  btn.classList.add("active");
}

// -------- Upload Image Detection --------
async function uploadImage() {
  const fileInput = document.getElementById("uploadInput");
  if (fileInput.files.length === 0) return alert("Please choose an image.");

  const formData = new FormData();
  formData.append("image", fileInput.files[0]);

  try {
    const res = await fetch("http://127.0.0.1:5000/detect", {
      method: "POST",
      body: formData
    });

    if (!res.ok) throw new Error(`Server responded with ${res.status}`);
    const data = await res.json();
    console.log("Upload detection results:", data);

    // Handle backend errors/messages
    if (data.error) {
      document.getElementById("uploadResult").innerHTML = `<p style='color:red;'>Error: ${data.error}</p>`;
      return;
    }
    if (data.message) {
      document.getElementById("uploadResult").innerHTML = `<p>${data.message}</p>`;
      return;
    }

    const img = new Image();
    img.src = URL.createObjectURL(fileInput.files[0]);
    img.onload = () => {
      let uploadCanvas = document.createElement("canvas");
      let uploadCtx = uploadCanvas.getContext("2d");
      uploadCanvas.width = img.width;
      uploadCanvas.height = img.height;
      uploadCtx.drawImage(img, 0, 0);

      if (data.length === 0) {
        document.getElementById("uploadResult").innerHTML = "<p>No objects detected.</p>";
        return;
      }

      let output = "<h3>Results:</h3><ul>";

      // Draw boxes + labels
      data.forEach(item => {
        if (!item.box) return; // safety check
        const [x1, y1, x2, y2] = item.box;
        uploadCtx.strokeStyle = "lime";
        uploadCtx.lineWidth = 2;
        uploadCtx.strokeRect(x1, y1, x2 - x1, y2 - y1);

        let label = `${item.label || "Unknown"} ${(item.confidence * 100).toFixed(1)}%`;
        if (item.gender) label += ` | ${item.gender}, ${item.age}`;

        uploadCtx.fillStyle = "lime";
        uploadCtx.font = "14px Arial";
        uploadCtx.fillText(label, x1, y1 > 20 ? y1 - 5 : y1 + 15);

        output += `<li>${label}</li>`;
      });

      output += "</ul>";
      let container = document.getElementById("uploadResult");
      container.innerHTML = "";
      container.appendChild(uploadCanvas);
      container.innerHTML += output;
    };

  } catch (err) {
    console.error("Upload error:", err);
    document.getElementById("uploadResult").innerHTML = `<p style='color:red;'>Error detecting image: ${err.message}</p>`;
  }
}

// -------- Live Webcam Detection --------
navigator.mediaDevices.getUserMedia({ video: true })
  .then(stream => {
    video.srcObject = stream;
    video.onloadedmetadata = () => {
      overlay.width = video.videoWidth;
      overlay.height = video.videoHeight;
    };
  })
  .catch(err => alert("Webcam error: " + err));

function startLive() {
  setInterval(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const tempCtx = canvas.getContext("2d");
    tempCtx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg"));
    const formData = new FormData();
    formData.append("image", blob, "frame.jpg");

    try {
      const response = await fetch("http://127.0.0.1:5000/detect_live", {
        method: "POST",
        body: formData
      });

      if (!response.ok) throw new Error(`Server responded with ${response.status}`);
      const data = await response.json();
      console.log("Live detection results:", data);

      if (data.error) {
        document.getElementById("liveResult").innerHTML = `<p style='color:red;'>Error: ${data.error}</p>`;
        return;
      }
      if (data.message) {
        document.getElementById("liveResult").innerHTML = `<p>${data.message}</p>`;
        return;
      }

      ctx.clearRect(0, 0, overlay.width, overlay.height);
      ctx.drawImage(video, 0, 0, overlay.width, overlay.height);

      if (data.length === 0) {
        document.getElementById("liveResult").innerHTML = "<p>No objects detected.</p>";
        return;
      }

      let liveOutput = "<h3>Live Results:</h3><ul>";
      data.forEach(item => {
        if (!item.box) return; // safety check
        const [x1, y1, x2, y2] = item.box;
        ctx.strokeStyle = "lime";
        ctx.lineWidth = 2;
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

        let label = `${item.label || "Unknown"} ${(item.confidence * 100).toFixed(1)}%`;
        if (item.gender) label += ` | ${item.gender}, ${item.age}`;

        ctx.fillStyle = "lime";
        ctx.font = "14px Arial";
        ctx.fillText(label, x1, y1 > 20 ? y1 - 5 : y1 + 15);

        liveOutput += `<li>${label}</li>`;
      });

      liveOutput += "</ul>";
      document.getElementById("liveResult").innerHTML = liveOutput;

    } catch (err) {
      console.error("Live error:", err);
      document.getElementById("liveResult").innerHTML = `<p style='color:red;'>Error in live detection: ${err.message}</p>`;
    }
  }, 2000);
}
