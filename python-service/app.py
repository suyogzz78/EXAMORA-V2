# import mediapipe as mp
# from mediapipe import solutions

# from flask import Flask, request, jsonify
# from flask_cors import CORS
# import face_recognition
# import numpy as np
# import cv2
# import base64
# import os
# from sklearn.neighbors import KNeighborsClassifier
# from sklearn.preprocessing import LabelEncoder
# import mediapipe as mp
# from datetime import datetime
# import hashlib
# import logging
# from pymongo import MongoClient
# from dotenv import load_dotenv
# from bson import ObjectId
# from ultralytics import YOLO

# # ====== LOAD ENV VARIABLES ======
# load_dotenv()
# MONGODB_URI = os.getenv('MONGODB_URI')

# if not MONGODB_URI:
#     raise ValueError("❌ MONGODB_URI not found in .env file")

# # ====== LOGGING ======
# logging.basicConfig(level=logging.INFO)
# logger = logging.getLogger(__name__)

# app = Flask(__name__)
# CORS(app)

# # ====== MONGODB CONNECTION ======
# try:
#     client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
#     client.admin.command('ping')
#     db = client.examora
#     users_col = db.users
#     sessions_col = db.sessions
#     logger.info("✅ Connected to MongoDB")
# except Exception as e:
#     logger.error(f"❌ MongoDB connection failed: {e}")
#     raise

# # ====== PERSISTENT STATE ======
# knn_model = None
# label_encoder = None
# student_embeddings_cache = {}

# # ====== LOAD YOLO MODEL FOR GADGET DETECTION ======
# try:
#     yolo_model = YOLO('yolov8n.pt')  # Lightweight YOLO model
#     logger.info("✅ YOLO model loaded for gadget detection")
# except Exception as e:
#     logger.warning(f"⚠️ YOLO model not loaded: {e}")
#     yolo_model = None

# # ====== MEDIAPIPE INITIALIZATION ======
# mp_face_mesh = mp.solutions.face_mesh
# mp_hands = mp.solutions.hands

# face_mesh = mp_face_mesh.FaceMesh(
#     static_image_mode=False,
#     max_num_faces=2,
#     refine_landmarks=True,
#     min_detection_confidence=0.5,
#     min_tracking_confidence=0.5
# )

# hands = mp_hands.Hands(
#     static_image_mode=False,
#     max_num_hands=2,
#     min_detection_confidence=0.5,
#     min_tracking_confidence=0.5
# )

# # ====== LOAD EMBEDDINGS ======
# def load_embeddings_from_db():
#     global knn_model, label_encoder, student_embeddings_cache
    
#     student_embeddings_cache = {}
#     all_embeddings = []
#     all_student_ids = []
    
#     try:
#         users = users_col.find({'faceDescriptors': {'$exists': True, '$ne': []}})
        
#         for user in users:
#             student_id = str(user['_id'])
#             face_descriptors = user.get('faceDescriptors', [])
            
#             if face_descriptors and len(face_descriptors) > 0:
#                 student_embeddings_cache[student_id] = []
#                 for desc in face_descriptors:
#                     embedding = np.array(desc, dtype=np.float64)
#                     student_embeddings_cache[student_id].append(embedding)
#                     all_embeddings.append(embedding)
#                     all_student_ids.append(student_id)
        
#         logger.info(f"✅ Loaded {len(all_embeddings)} embeddings from {len(student_embeddings_cache)} students")
        
#         if len(all_embeddings) >= 6 and len(set(all_student_ids)) >= 2:
#             X = np.array(all_embeddings)
#             y = np.array(all_student_ids)
            
#             label_encoder = LabelEncoder()
#             y_encoded = label_encoder.fit_transform(y)
            
#             knn_model = KNeighborsClassifier(n_neighbors=min(3, len(np.unique(y_encoded))))
#             knn_model.fit(X, y_encoded)
            
#             logger.info(f"✅ KNN model trained with {len(np.unique(y_encoded))} students")
#             return True
        
#         return False
#     except Exception as e:
#         logger.error(f"Error loading embeddings: {e}")
#         return False

# # ====== HEAD POSE CALCULATION ======
# def get_head_pose(landmarks, image_shape):
#     h, w = image_shape[:2]
    
#     # Get key points
#     left_eye = np.array([landmarks[33].x * w, landmarks[33].y * h])
#     right_eye = np.array([landmarks[263].x * w, landmarks[263].y * h])
#     nose_tip = np.array([landmarks[4].x * w, landmarks[4].y * h])
#     nose_bridge = np.array([landmarks[168].x * w, landmarks[168].y * h])
#     chin = np.array([landmarks[152].x * w, landmarks[152].y * h])
    
#     # Yaw (left/right)
#     eye_center = (left_eye + right_eye) / 2
#     yaw = (nose_tip[0] - eye_center[0]) / (right_eye[0] - left_eye[0]) * 45
    
#     # Pitch (up/down)
#     pitch = (nose_tip[1] - chin[1]) / (nose_bridge[1] - chin[1]) * 30
    
#     # Roll (tilt)
#     dy = left_eye[1] - right_eye[1]
#     dx = left_eye[0] - right_eye[0]
#     roll = np.arctan2(dy, dx) * 180 / np.pi
    
#     return {
#         'yaw': float(np.clip(yaw, -45, 45)),
#         'pitch': float(np.clip(pitch, -30, 30)),
#         'roll': float(np.clip(roll, -25, 25))
#     }

# # ====== EYE GAZE TRACKING ======
# def get_gaze(landmarks, image_shape):
#     try:
#         # Get iris positions
#         left_iris = landmarks[468]
#         right_iris = landmarks[473]
        
#         # Get eye corners
#         left_eye_inner = landmarks[133]
#         left_eye_outer = landmarks[33]
#         right_eye_inner = landmarks[362]
#         right_eye_outer = landmarks[263]
        
#         # Horizontal gaze (X)
#         left_eye_width = abs(left_eye_outer.x - left_eye_inner.x)
#         right_eye_width = abs(right_eye_outer.x - right_eye_inner.x)
        
#         if left_eye_width > 0:
#             left_gaze = (left_iris.x - left_eye_inner.x) / left_eye_width - 0.5
#         else:
#             left_gaze = 0
            
#         if right_eye_width > 0:
#             right_gaze = (right_iris.x - right_eye_inner.x) / right_eye_width - 0.5
#         else:
#             right_gaze = 0
        
#         gaze_x = (left_gaze + right_gaze) / 2
        
#         # Vertical gaze (Y)
#         left_eye_top = landmarks[159]
#         left_eye_bottom = landmarks[145]
#         left_eye_height = abs(left_eye_bottom.y - left_eye_top.y)
        
#         if left_eye_height > 0:
#             gaze_y = (left_iris.y - left_eye_top.y) / left_eye_height - 0.5
#         else:
#             gaze_y = 0
        
#         return {
#             'x': float(np.clip(gaze_x * 2, -1, 1)),
#             'y': float(np.clip(gaze_y * 2, -1, 1)),
#             'eyes_open': left_eye_height > 0.01
#         }
#     except:
#         return {'x': 0, 'y': 0, 'eyes_open': True}

# # ====== GADGET DETECTION using YOLO ======
# def detect_gadgets(image_rgb):
#     gadgets = []
    
#     # Use YOLO if available
#     if yolo_model:
#         results = yolo_model(image_rgb, verbose=False)
        
#         for r in results:
#             for box in r.boxes:
#                 cls_id = int(box.cls[0])
#                 conf = float(box.conf[0])
                
#                 # Phone, laptop, tablet detection
#                 if cls_id in [67, 73, 76]:  # cell phone, laptop, tablet
#                     gadgets.append({
#                         'type': 'phone' if cls_id == 67 else 'laptop' if cls_id == 73 else 'tablet',
#                         'confidence': conf
#                     })
    
#     # Fallback to contour detection if YOLO not available
#     else:
#         gray = cv2.cvtColor(image_rgb, cv2.COLOR_RGB2GRAY)
#         edges = cv2.Canny(gray, 50, 150)
#         contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
#         for contour in contours:
#             area = cv2.contourArea(contour)
#             perimeter = cv2.arcLength(contour, True)
            
#             if perimeter > 0 and 5000 < area < 50000:
#                 approx = cv2.approxPolyDP(contour, 0.02 * perimeter, True)
#                 if len(approx) == 4:
#                     gadgets.append({'type': 'phone', 'confidence': 0.6})
#                     break
    
#     return gadgets

# # ====== API ENDPOINTS ======

# @app.route('/health', methods=['GET'])
# def health():
#     return jsonify({'status': 'healthy'})

# @app.route('/status', methods=['GET'])
# def status():
#     return jsonify({
#         'students': len(student_embeddings_cache),
#         'model_ready': knn_model is not None,
#         'yolo_loaded': yolo_model is not None
#     })

# @app.route('/register-face', methods=['POST'])
# def register_face():
#     try:
#         data = request.json
#         image_base64 = data.get('image')
#         student_id = data.get('studentId')
        
#         if ',' in image_base64:
#             image_base64 = image_base64.split(',')[1]
#         img_data = base64.b64decode(image_base64)
#         nparr = np.frombuffer(img_data, np.uint8)
#         image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
#         image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
#         face_encodings = face_recognition.face_encodings(image_rgb)
        
#         if not face_encodings:
#             return jsonify({'success': False, 'error': 'No face detected'}), 400
        
#         embedding = face_encodings[0].tolist()
        
#         users_col.update_one(
#             {'_id': ObjectId(student_id)},
#             {'$push': {'faceDescriptors': embedding}, '$set': {'faceRegisteredAt': datetime.now()}}
#         )
        
#         load_embeddings_from_db()
        
#         return jsonify({'success': True, 'message': 'Face registered'})
#     except Exception as e:
#         return jsonify({'success': False, 'error': str(e)}), 500

# @app.route('/verify-face', methods=['POST'])
# def verify_face():
#     try:
#         data = request.json
#         image_base64 = data.get('image')
#         expected_id = data.get('studentId')
        
#         if not image_base64:
#             return jsonify({'verified': False}), 200
        
#         if ',' in image_base64:
#             image_base64 = image_base64.split(',')[1]
#         img_data = base64.b64decode(image_base64)
#         nparr = np.frombuffer(img_data, np.uint8)
#         image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
#         image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
#         face_encodings = face_recognition.face_encodings(image_rgb)
        
#         if not face_encodings:
#             return jsonify({'verified': False, 'error': 'No face'}), 200
        
#         live_embedding = face_encodings[0]
        
#         if knn_model is None:
#             return jsonify({'verified': True, 'confidence': 0.8}), 200
        
#         distances, _ = knn_model.kneighbors([live_embedding], n_neighbors=3)
#         predicted = label_encoder.inverse_transform(knn_model.predict([live_embedding]))[0]
#         confidence = max(0, 1 - (distances[0][0] / 0.6))
#         verified = (predicted == expected_id) and confidence > 0.5
        
#         return jsonify({'verified': verified, 'confidence': float(confidence), 'predicted': predicted})
#     except Exception as e:
#         return jsonify({'verified': False, 'error': str(e)}), 500

# @app.route('/analyze-frame', methods=['POST'])
# def analyze_frame():
#     try:
#         data = request.json
#         image_base64 = data.get('image')
#         session_id = data.get('sessionId', 'default')
        
#         if not image_base64:
#             return jsonify({'faceCount': 0, 'violations': []})
        
#         if ',' in image_base64:
#             image_base64 = image_base64.split(',')[1]
#         img_data = base64.b64decode(image_base64)
#         nparr = np.frombuffer(img_data, np.uint8)
#         image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
#         image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
#         violations = []
#         head_pose = {'yaw': 0, 'pitch': 0, 'roll': 0}
#         gaze = {'x': 0, 'y': 0}
#         face_count = 0
        
#         # Face and head pose detection
#         face_results = face_mesh.process(image_rgb)
        
#         if face_results.multi_face_landmarks:
#             face_count = len(face_results.multi_face_landmarks)
#             landmarks = face_results.multi_face_landmarks[0].landmark
            
#             head_pose = get_head_pose(landmarks, image.shape)
#             gaze = get_gaze(landmarks, image.shape)
            
#             # Head pose violations
#             if abs(head_pose['yaw']) > 20:
#                 violations.append({'type': 'head_turned', 'severity': 'medium', 'value': head_pose['yaw']})
            
#             if abs(head_pose['pitch']) > 20:
#                 violations.append({'type': 'head_tilted', 'severity': 'medium', 'value': head_pose['pitch']})
            
#             # Gaze violation
#             gaze_magnitude = (gaze['x']**2 + gaze['y']**2) ** 0.5
#             if gaze_magnitude > 0.6:
#                 violations.append({'type': 'gaze_off_screen', 'severity': 'medium'})
            
#             if face_count > 1:
#                 violations.append({'type': 'multiple_faces', 'severity': 'high'})
#         else:
#             violations.append({'type': 'no_face', 'severity': 'high'})
        
#         # Hand detection
#         hand_results = hands.process(image_rgb)
#         if hand_results.multi_hand_landmarks:
#             violations.append({'type': 'hands_detected', 'severity': 'high'})
        
#         # Gadget detection with YOLO
#         gadgets = detect_gadgets(image_rgb)
#         for gadget in gadgets:
#             violations.append({'type': 'gadget_detected', 'severity': 'high', 'gadget': gadget['type']})
        
#         return jsonify({
#             'faceCount': face_count,
#             'headPose': head_pose,
#             'gaze': gaze,
#             'violations': violations,
#             'gadgets': gadgets,
#             'timestamp': datetime.now().isoformat()
#         })
#     except Exception as e:
#         logger.error(f"Analyze error: {e}")
#         return jsonify({'faceCount': 0, 'violations': []})

# @app.route('/start-session', methods=['POST'])
# def start_session():
#     try:
#         data = request.json
#         student_id = data.get('studentId')
#         exam_id = data.get('examId', 'default')
        
#         session_id = hashlib.md5(f"{student_id}{exam_id}{datetime.now()}".encode()).hexdigest()
        
#         sessions_col.insert_one({
#             'session_id': session_id,
#             'student_id': student_id,
#             'exam_id': exam_id,
#             'start_time': datetime.now(),
#             'status': 'active'
#         })
        
#         return jsonify({'success': True, 'sessionId': session_id})
#     except Exception as e:
#         return jsonify({'success': False, 'error': str(e)}), 500

# @app.route('/end-session', methods=['POST'])
# def end_session():
#     try:
#         data = request.json
#         session_id = data.get('sessionId')
        
#         sessions_col.update_one(
#             {'session_id': session_id},
#             {'$set': {'status': 'completed', 'end_time': datetime.now()}}
#         )
        
#         return jsonify({'success': True})
#     except Exception as e:
#         return jsonify({'success': False, 'error': str(e)}), 500

# if __name__ == '__main__':
#     load_embeddings_from_db()
#     logger.info("🚀 Proctoring Service on port 5001")
#     logger.info(f"   Students: {len(student_embeddings_cache)}")
#     logger.info(f"   KNN: {'Trained' if knn_model else 'Not trained'}")
#     logger.info(f"   YOLO: {'Loaded' if yolo_model else 'Not loaded'}")
#     app.run(host='0.0.0.0', port=5001, debug=False)
from flask import Flask, request, jsonify
from flask_cors import CORS
import face_recognition
import numpy as np
import cv2
import base64
import os
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import LabelEncoder
from datetime import datetime
import hashlib
import logging
from pymongo import MongoClient
from dotenv import load_dotenv
from bson import ObjectId

# ====== LOAD ENV VARIABLES ======
load_dotenv()
MONGODB_URI = os.getenv('MONGODB_URI')

if not MONGODB_URI:
    raise ValueError("MONGODB_URI not found in .env file")

# ====== LOGGING ======
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

# ====== MONGODB CONNECTION ======
try:
    client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
    client.admin.command('ping')
    db = client.examora
    users_col = db.users
    sessions_col = db.sessions
    logger.info("✅ Connected to MongoDB")
except Exception as e:
    logger.error(f" MongoDB connection failed: {e}")
    raise

# ====== PERSISTENT STATE ======
knn_model = None
label_encoder = None
student_embeddings_cache = {}

# ====== LOAD EMBEDDINGS ======
def load_embeddings_from_db():
    global knn_model, label_encoder, student_embeddings_cache
    
    student_embeddings_cache = {}
    all_embeddings = []
    all_student_ids = []
    
    try:
        users = users_col.find({'faceDescriptors': {'$exists': True, '$ne': []}})
        
        for user in users:
            student_id = str(user['_id'])
            face_descriptors = user.get('faceDescriptors', [])
            
            if face_descriptors and len(face_descriptors) > 0:
                student_embeddings_cache[student_id] = []
                for desc in face_descriptors:
                    embedding = np.array(desc, dtype=np.float64)
                    student_embeddings_cache[student_id].append(embedding)
                    all_embeddings.append(embedding)
                    all_student_ids.append(student_id)
        
        logger.info(f"✅ Loaded {len(all_embeddings)} embeddings from {len(student_embeddings_cache)} students")
        
        if len(all_embeddings) >= 6 and len(set(all_student_ids)) >= 2:
            X = np.array(all_embeddings)
            y = np.array(all_student_ids)
            
            label_encoder = LabelEncoder()
            y_encoded = label_encoder.fit_transform(y)
            
            knn_model = KNeighborsClassifier(n_neighbors=min(3, len(np.unique(y_encoded))))
            knn_model.fit(X, y_encoded)
            
            logger.info(f"✅ KNN model trained with {len(np.unique(y_encoded))} students")
            return True
        
        return False
    except Exception as e:
        logger.error(f"Error loading embeddings: {e}")
        return False

# ====== SIMPLE FACE DETECTION (OpenCV only) ======
face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')

# ====== API ENDPOINTS ======

@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'healthy'})

@app.route('/status', methods=['GET'])
def status():
    return jsonify({
        'students': len(student_embeddings_cache),
        'model_ready': knn_model is not None
    })

@app.route('/register-face', methods=['POST'])
def register_face():
    try:
        data = request.json
        image_base64 = data.get('image')
        student_id = data.get('studentId')
        
        if ',' in image_base64:
            image_base64 = image_base64.split(',')[1]
        img_data = base64.b64decode(image_base64)
        nparr = np.frombuffer(img_data, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
        face_encodings = face_recognition.face_encodings(image_rgb)
        
        if not face_encodings:
            return jsonify({'success': False, 'error': 'No face detected'}), 400
        
        embedding = face_encodings[0].tolist()
        
        users_col.update_one(
            {'_id': ObjectId(student_id)},
            {'$push': {'faceDescriptors': embedding}, '$set': {'faceRegisteredAt': datetime.now()}}
        )
        
        load_embeddings_from_db()
        
        return jsonify({'success': True, 'message': 'Face registered'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/verify-face', methods=['POST'])
def verify_face():
    try:
        data = request.json
        image_base64 = data.get('image')
        expected_id = data.get('studentId')
        
        if not image_base64:
            return jsonify({'verified': False}), 200
        
        if ',' in image_base64:
            image_base64 = image_base64.split(',')[1]
        img_data = base64.b64decode(image_base64)
        nparr = np.frombuffer(img_data, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
        face_encodings = face_recognition.face_encodings(image_rgb)
        
        if not face_encodings:
            return jsonify({'verified': False, 'error': 'No face'}), 200
        
        live_embedding = face_encodings[0]
        
        if knn_model is None:
            return jsonify({'verified': True, 'confidence': 0.8}), 200
        
        distances, _ = knn_model.kneighbors([live_embedding], n_neighbors=3)
        predicted = label_encoder.inverse_transform(knn_model.predict([live_embedding]))[0]
        confidence = max(0, 1 - (distances[0][0] / 0.6))
        verified = (predicted == expected_id) and confidence > 0.5
        
        return jsonify({'verified': verified, 'confidence': float(confidence), 'predicted': predicted})
    except Exception as e:
        return jsonify({'verified': False, 'error': str(e)}), 500

@app.route('/analyze-frame', methods=['POST'])
def analyze_frame():
    try:
        data = request.json
        image_base64 = data.get('image')
        
        if not image_base64:
            return jsonify({'faceCount': 0, 'violations': []})
        
        if ',' in image_base64:
            image_base64 = image_base64.split(',')[1]
        img_data = base64.b64decode(image_base64)
        nparr = np.frombuffer(img_data, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        
        faces = face_cascade.detectMultiScale(gray, 1.1, 5)
        face_count = len(faces)
        
        violations = []
        if face_count == 0:
            violations.append({'type': 'no_face', 'severity': 'high'})
        if face_count > 1:
            violations.append({'type': 'multiple_faces', 'severity': 'high'})
        
        return jsonify({
            'faceCount': face_count,
            'headPose': {'yaw': 0, 'pitch': 0, 'roll': 0},
            'gaze': {'x': 0, 'y': 0},
            'violations': violations,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Analyze error: {e}")
        return jsonify({'faceCount': 0, 'violations': []})

@app.route('/start-session', methods=['POST'])
def start_session():
    try:
        data = request.json
        student_id = data.get('studentId')
        exam_id = data.get('examId', 'default')
        
        session_id = hashlib.md5(f"{student_id}{exam_id}{datetime.now()}".encode()).hexdigest()
        
        sessions_col.insert_one({
            'session_id': session_id,
            'student_id': student_id,
            'exam_id': exam_id,
            'start_time': datetime.now(),
            'status': 'active'
        })
        
        return jsonify({'success': True, 'sessionId': session_id})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/end-session', methods=['POST'])
def end_session():
    try:
        data = request.json
        session_id = data.get('sessionId')
        
        sessions_col.update_one(
            {'session_id': session_id},
            {'$set': {'status': 'completed', 'end_time': datetime.now()}}
        )
        
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    load_embeddings_from_db()
    logger.info("🚀 Proctoring Service on port 5001")
    logger.info(f"   Students: {len(student_embeddings_cache)}")
    logger.info(f"   KNN: {'Trained' if knn_model else 'Not trained'}")
    app.run(host='0.0.0.0', port=5001, debug=False)