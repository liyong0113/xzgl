import axios from 'axios';
import { ElMessage } from 'element-plus';

const http = axios.create({ baseURL: import.meta.env.VITE_API_BASE || '/api', timeout: 15000 });

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body.code !== 0) {
      ElMessage.error(body.message || '操作失败');
      return Promise.reject(new Error(body.message || '操作失败'));
    }
    return body.data;
  },
  (error) => {
    ElMessage.error(error.response?.data?.message || '网络异常');
    return Promise.reject(error);
  }
);

export default http;
