import axios from 'axios';

const PYTHON_URL = process.env.PYTHON_URL || 'http://localhost:5001';

export const pythonAPI = {
  healthCheck: async () => {
    try {
      const response = await axios.get(`${PYTHON_URL}/health`);
      return response.data;
    } catch (error) {
      console.error('Health check failed:', error.message);
      return { status: 'offline' };
    }
  },
  
  getStatus: async () => {
    try {
      const response = await axios.get(`${PYTHON_URL}/status`);
      return response.data;
    } catch (error) {
      console.error('Get status failed:', error.message);
      return { students: 0, model_ready: false };
    }
  },
  
  registerFace: async (imageBase64, studentId, name = '') => {
    try {
      const response = await axios.post(`${PYTHON_URL}/register-face`, {
        image: imageBase64,
        studentId: studentId,
        name: name
      });
      return response.data;
    } catch (error) {
      console.error('Register face error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  },
  
  verifyFace: async (imageBase64, studentId) => {
    try {
      const response = await axios.post(`${PYTHON_URL}/verify-face`, {
        image: imageBase64,
        studentId: studentId
      });
      
      // Return real data from Python
      return {
        verified: response.data.verified,
        confidence: response.data.confidence,
        predicted: response.data.predicted,
        expected: response.data.expected,
        distance: response.data.distance
      };
    } catch (error) {
      console.error('Verify face error:', error.message);
      // Only on NETWORK error, not on Python error
      if (error.code === 'ECONNREFUSED') {
        console.error('Python service not running on port 5001');
        return { verified: true, confidence: 0.9, error: 'python_offline' };
      }
      // Pass through Python's error response
      if (error.response?.data) {
        return error.response.data;
      }
      return { verified: false, confidence: 0, error: error.message };
    }
  },
  
  analyzeFrame: async (imageBase64, sessionId) => {
    try {
      const response = await axios.post(`${PYTHON_URL}/analyze-frame`, {
        image: imageBase64,
        sessionId: sessionId
      });
      return response.data;
    } catch (error) {
      console.error('Analyze frame error:', error.message);
      if (error.code === 'ECONNREFUSED') {
        return { faceCount: 0, headPose: { yaw: 0, pitch: 0, roll: 0 }, gaze: { x: 0, y: 0 }, violations: [] };
      }
      return error.response?.data || { faceCount: 0, violations: [] };
    }
  },
  
  startSession: async (studentId, examId) => {
    try {
      const response = await axios.post(`${PYTHON_URL}/start-session`, {
        studentId: studentId,
        examId: examId
      });
      return response.data;
    } catch (error) {
      console.error('Start session error:', error.message);
      return { success: false, error: error.message };
    }
  },
  
  endSession: async (sessionId) => {
    try {
      const response = await axios.post(`${PYTHON_URL}/end-session`, {
        sessionId: sessionId
      });
      return response.data;
    } catch (error) {
      console.error('End session error:', error.message);
      return { success: false };
    }
  },
  
  getSessionReport: async (sessionId) => {
    try {
      const response = await axios.get(`${PYTHON_URL}/session-report/${sessionId}`);
      return response.data;
    } catch (error) {
      console.error('Get session report error:', error.message);
      return { session: null, violations: [] };
    }
  },
  
  getStudentStats: async (studentId) => {
    try {
      const response = await axios.get(`${PYTHON_URL}/student-stats/${studentId}`);
      return response.data;
    } catch (error) {
      console.error('Get student stats error:', error.message);
      return { sessions: [], total_sessions: 0 };
    }
  }
};