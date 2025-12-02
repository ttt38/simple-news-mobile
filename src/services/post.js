// services/post.js
import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:3001';

export { API_BASE };

// 创建axios实例，添加性能优化配置
const api = axios.create({
    baseURL: API_BASE,
    timeout: 10000,
    // 添加缓存控制头
    headers: {
        'Accept': 'application/json'
    },
    // 启用HTTP/2
    http2: true
});

// 请求拦截器，自动添加token
api.interceptors.request.use(config => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// 简单的内存缓存实现
const cache = new Map();
const CACHE_DURATION = 30000; // 30秒缓存

// 缓存键生成函数
const generateCacheKey = (url, params) => {
    return `${url}_${JSON.stringify(params)}`;
};

// 缓存检查函数
const getFromCache = (key) => {
    const cached = cache.get(key);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
        return cached.data;
    }
    // 清除过期缓存
    if (cached) {
        cache.delete(key);
    }
    return null;
};

// 缓存设置函数
const setToCache = (key, data) => {
    cache.set(key, {
        data,
        timestamp: Date.now()
    });
};

export const getPosts = async (params) => {
    // 生成缓存键
    const cacheKey = generateCacheKey('/posts', params);

    // 检查缓存
    const cachedData = getFromCache(cacheKey);
    if (cachedData) {
        console.log('从缓存获取数据');
        return cachedData;
    }

    try {
        // 使用 AbortController 支持请求取消
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        const response = await api.get('/posts', {
            params,
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        // 确保返回数据按时间倒序排序
        let result;
        if (Array.isArray(response.data)) {
            const sortedData = [...response.data].sort((a, b) =>
                new Date(b.createTime) - new Date(a.createTime)
            );
            result = { data: sortedData };
        } else if (response.data && Array.isArray(response.data.data)) {
            const sortedData = [...response.data.data].sort((a, b) =>
                new Date(b.createTime) - new Date(a.createTime)
            );
            result = { ...response.data, data: sortedData };
        } else {
            result = response.data;
        }

        // 设置缓存
        setToCache(cacheKey, result);

        return result;
    } catch (error) {
        // 处理请求取消
        if (error.name === 'AbortError') {
            console.warn('请求超时已取消');
        } else {
            console.error('获取文章列表失败:', error);
        }
        throw error;
    }
};

// 根据标签获取相似文章
export const getSimilarPosts = async (tags, currentPostId, limit = 5) => {
    try {
        const response = await api.get('/posts/similar', {
            params: {
                tags: tags.join(','),
                excludeId: currentPostId,
                limit
            }
        });

        // 确保返回数据按时间倒序排序
        let result;
        if (Array.isArray(response.data)) {
            const sortedData = [...response.data].sort((a, b) =>
                new Date(b.createTime) - new Date(a.createTime)
            );
            result = sortedData;
        } else if (response.data && Array.isArray(response.data.data)) {
            const sortedData = [...response.data.data].sort((a, b) =>
                new Date(b.createTime) - new Date(a.createTime)
            );
            result = sortedData;
        } else {
            result = response.data;
        }

        return result;
    } catch (error) {
        console.error('获取相似文章失败:', error);
        return [];
    }
};

// 获取热门标签
export const getPopularTags = async () => {
    try {
        const response = await api.get('/posts/tags/popular');

        // 处理不同的返回格式
        if (response.data && Array.isArray(response.data.data)) {
            return response.data.data;
        } else if (Array.isArray(response.data)) {
            return response.data;
        }
        return [];
    } catch (error) {
        console.error('获取热门标签失败:', error);
        return [];
    }
};

// 预加载图片函数 - 优化图片加载性能
export const preloadImages = (imageUrls) => {
    if (!imageUrls || !Array.isArray(imageUrls)) return;

    imageUrls.forEach(url => {
        if (typeof url === 'string' && url.trim()) {
            const img = new Image();
            img.src = url;
            img.style.display = 'none';
        }
    });
};

// 以下函数保持不变，但添加了性能优化注释

export const getPostDetail = async (id) => {
    try {
        const response = await api.get(`/posts/${id}`);
        return response.data;
    } catch (error) {
        console.error('获取文章详情失败:', error);
        throw error;
    }
};

export const createPost = async (data) => {
    try {
        // 获取当前本地时间
        const now = new Date();

        // 简化时间格式化，避免多次字符串操作
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');

        const createTime = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

        const postWithTime = {
            ...data,
            createTime
        };

        const response = await api.post('/posts', postWithTime);

        // 清除列表缓存，确保下次获取最新数据
        cache.clear();

        return response.data;
    } catch (error) {
        console.error('创建文章失败:', error);
        throw error.response?.data || new Error('创建文章失败');
    }
};

export const updatePost = async (id, data) => {
    try {
        const originalPost = await getPostDetail(id);

        const updateData = {
            ...data,
            createTime: originalPost?.createTime || originalPost?.data?.createTime
        };

        const response = await api.put(`/posts/${id}`, updateData);

        // 清除缓存
        cache.clear();

        return response.data;
    } catch (error) {
        console.error('更新文章失败:', error);
        throw error.response?.data || new Error('更新文章失败');
    }
};

export const uploadFile = async (file) => {
    try {
        const formData = new FormData();
        formData.append('image', file);

        // 使用更高的超时时间处理文件上传
        const response = await api.post('/upload/image', formData, {
            headers: {},
            timeout: 30000 // 30秒超时
        });

        return response.data;
    } catch (error) {
        console.error('文件上传失败:', error);
        throw error.response?.data || new Error('文件上传失败');
    }
};

// 保存文章标签
export const savePostTags = async (postId, tags) => {
    try {
        const response = await api.post(`/posts/${postId}/tags`, {
            tags
        });
        return response.data;
    } catch (error) {
        console.error('保存文章标签失败:', error);
        throw error;
    }
};

