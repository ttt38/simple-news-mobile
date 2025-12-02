import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:3001';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

export const login = async (data) => {
  try {
    const response = await api.post('/auth/login', data);
    const responseData = response.data;
    return {
      success: responseData.success ?? true,
      token: responseData.data?.token ?? responseData.token,
      user: responseData.data?.user ?? { username: data.username }
    };
  } catch (error) {
    console.error('登录请求错误:', error);

    // 改进错误信息提取逻辑，确保能够显示后端返回的具体错误信息
    let errorMessage = '登录失败，请检查用户名和密码';

    if (error.response) {
      // 服务器返回了错误响应
      console.log('错误响应数据:', error.response.data); // 添加调试日志

      if (error.response.data) {
        // 尝试提取具体的错误信息
        if (typeof error.response.data === 'string') {
          errorMessage = error.response.data;
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        } else if (error.response.data.error) {
          errorMessage = error.response.data.error;
        } else if (typeof error.response.data === 'object') {
          // 遍历对象寻找可能的错误信息字段
          for (const [, value] of Object.entries(error.response.data)) {
            if (typeof value === 'string') {
              errorMessage = value;
              break;
            }
          }
          // 如果没找到合适的错误信息，则转换为字符串
          if (errorMessage === '登录失败，请检查用户名和密码') {
            errorMessage = JSON.stringify(error.response.data);
          }
        }
      }

      // 特别处理401状态码的情况
      if (error.response.status === 401) {
        // 根据后端日志，尝试直接设置用户不存在的错误信息
        if (error.response.data && typeof error.response.data === 'string') {
          errorMessage = error.response.data;
        } else {
          errorMessage = '用户名或密码错误，用户不存在';
        }
      }
    } else if (error.request) {
      // 请求已发出，但没有收到响应
      errorMessage = '网络错误，请检查网络连接';
    } else if (error.message) {
      errorMessage = error.message;
    }

    console.log('最终错误信息:', errorMessage); // 添加调试日志
    throw new Error(errorMessage);
  }
};

export const register = async (data) => {
  try {
    const response = await api.post('/auth/register', data);
    return {
      success: response.data.success || true,
      message: response.data.message || '注册成功'
    };
  } catch (error) {
    throw error.response?.data || new Error('注册失败');
  }
};

export const logout = () => {
  localStorage.removeItem('token');
};

// 添加模拟数据，以便在开发环境中测试
// export const mockLogin = (data) => {
//   // 模拟登录成功
//   return Promise.resolve({
//     success: true,
//     token: 'mock-token-123456',
//     user: {
//       username: data.username,
//       id: 1
//     }
//   });
// };

