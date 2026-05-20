import axios from 'axios';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 15000
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('worker_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body.code !== 0) throw new Error(body.message || '操作失败');
    return body.data;
  },
  (error) => {
    if (!error.response) {
      throw new Error('后端服务未启动或无法连接');
    }
    throw new Error(error.response.data?.message || error.message || '网络异常');
  }
);

export default http;
