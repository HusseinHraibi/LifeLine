import axios from 'axios';

const apiOrigin = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: `${apiOrigin.replace(/\/+$/, '')}/api`,
  timeout: 10000
});

export default api;
