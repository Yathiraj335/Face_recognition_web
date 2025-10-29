from flask import Flask, request, jsonify
import cv2, numpy as np

app = Flask(__name__)

# Load models
print("[INFO] Loading models...")
object_net = cv2.dnn.readNetFromCaffe(
    "models/deploy.prototxt", 
    "models/mobilenet_iter_73000.caffemodel"
)
class_names = open("models/voc.names").read().strip().split("\n")
print(f"[INFO] Loaded {len(class_names)} class labels.")

age_net = cv2.dnn.readNetFromCaffe(
    "models/age_deploy.prototxt", 
    "models/age_net.caffemodel"
)
gender_net = cv2.dnn.readNetFromCaffe(
    "models/gender_deploy.prototxt", 
    "models/gender_net.caffemodel"
)
print("[INFO] Age and Gender models loaded.")

AGE_LIST = ["(0-2)", "(4-6)", "(8-12)", "(15-20)", 
            "(25-32)", "(38-43)", "(48-53)", "(60-100)"]
GENDER_LIST = ["Male", "Female"]

def analyze_image(image):
    (h, w) = image.shape[:2]
    results = []

    try:
        blob = cv2.dnn.blobFromImage(
            cv2.resize(image, (300, 300)), 
            0.007843, (300, 300), 127.5
        )
        object_net.setInput(blob)
        detections = object_net.forward()

        for i in range(detections.shape[2]):
            confidence = detections[0, 0, i, 2]
            if confidence > 0.2:
                idx = int(detections[0, 0, i, 1])
                label = class_names[idx] if idx < len(class_names) else "Unknown"
                box = detections[0, 0, i, 3:7] * np.array([w, h, w, h])
                (startX, startY, endX, endY) = box.astype("int")

                result = {
                    "label": label,
                    "confidence": float(confidence),
                    "box": [int(startX), int(startY), int(endX), int(endY)]
                }

                # Age/Gender only if detected as person
                if label == "person":
                    face = image[startY:endY, startX:endX]
                    if face.size > 0:
                        face_blob = cv2.dnn.blobFromImage(
                            face, 1.0, (227, 227),
                            (78.426, 87.769, 114.896), swapRB=False
                        )
                        # Gender prediction
                        gender_net.setInput(face_blob)
                        gender_preds = gender_net.forward()
                        gender = GENDER_LIST[gender_preds[0].argmax()]

                        # Age prediction
                        age_net.setInput(face_blob)
                        age_preds = age_net.forward()
                        age = AGE_LIST[age_preds[0].argmax()]

                        result["gender"] = gender
                        result["age"] = age

                results.append(result)
    except Exception as e:
        print(f"[ERROR] analyze_image failed: {e}")
    
    return results

@app.route('/detect', methods=['POST'])
def detect_image():
    try:
        file = request.files.get('image')
        if not file:
            return jsonify({"error": "No image uploaded"}), 400

        npimg = np.frombuffer(file.read(), np.uint8)
        img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
        if img is None:
            return jsonify({"error": "Invalid image format"}), 400

        results = analyze_image(img)
        return jsonify(results if results else [{"message": "No objects detected"}])

    except Exception as e:
        print(f"[ERROR] /detect failed: {e}")
        return jsonify({"error": str(e)}), 500


@app.route('/detect_live', methods=['POST'])
def detect_live():
    try:
        file = request.files.get('image')
        if not file:
            return jsonify({"error": "No frame received"}), 400

        npimg = np.frombuffer(file.read(), np.uint8)
        img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
        if img is None:
            return jsonify({"error": "Invalid frame format"}), 400

        results = analyze_image(img)
        return jsonify(results if results else [{"message": "No objects detected"}])

    except Exception as e:
        print(f"[ERROR] /detect_live failed: {e}")
        return jsonify({"error": str(e)}), 500

    except Exception as e:
        print(f"[ERROR] /detect_live failed: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    print("[INFO] Starting Flask server...")
    app.run(debug=True)
