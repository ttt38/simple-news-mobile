// pages/Publish.js
import React, { useState, useEffect, useRef } from 'react';
import { Button, ImageUploader } from 'antd-mobile';
import { useNavigate, useParams } from 'react-router-dom';
import { createPost, updatePost, getPostDetail, uploadFile } from '../services/post';
import axios from 'axios'; // 添加axios导入
// 导入富文本编辑器
import '@wangeditor/editor/dist/css/style.css';
import { Editor, Toolbar } from '@wangeditor/editor-for-react';

// 添加AI标签提取功能
const extractTagsFromContent = async (content) => {
    try {
            // 火山方舟模型配置
            const VOLC_API_KEY = process.env.VOLC_API_KEY || '42c89676-7628-42bc-8aa4-bce7d596c2fe';
            const VOLC_API_ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';

            // 准备发送给模型的消息
            const messages = [
                {
                    role: 'system',
                    content: '你是一个专业的内容标签提取助手。请根据提供的文章内容，提取3-5个最相关的标签。标签应该简洁、明确，能够准确反映文章主题。请只返回标签，用英文逗号分隔，不要添加任何其他文本。'
                },
                {
                    role: 'user',
                    content: `内容: ${content}...\n\n请提取3-5个标签:`
                }
            ];

            // 调用火山方舟模型（使用正确的端点和模型）
            const response = await axios.post(VOLC_API_ENDPOINT, {
                model: 'doubao-seed-1-6-lite-251015', 
                messages,
                temperature: 0.3,
                max_tokens: 100
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${VOLC_API_KEY}`
                }
            });

            // 处理模型返回的标签
            const tagText = response.data.choices[0]?.message?.content || '';
            const tags = tagText.split(',').map(tag => tag.trim()).filter(Boolean);

            // 确保返回3-5个标签
            if (tags.length < 3) {
                const commonTags = ['技术', '分享', '讨论'];
                commonTags.forEach(tag => {
                    if (!tags.includes(tag) && tags.length < 5) {
                        tags.push(tag);
                    }
                });
            }

            return tags.slice(0, 5);
        } catch (error) {
            // 添加详细的错误信息
            console.error('提取标签失败:', error.message || error);
            
            if (error.response) {
                console.error('状态码:', error.response.status);
                console.error('错误数据:', JSON.stringify(error.response.data, null, 2));
                console.error('请求头:', JSON.stringify(error.config.headers, null, 2));
            }
            
            // 失败时返回默认标签
            return ['技术', '分享'];
        }
};

// 辅助函数：去除HTML标签
function stripHtmlTags(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    return tempDiv.textContent || tempDiv.innerText || '';
}

// AI相关话题提取功能
export const extractTopicsFromContent = async (content) => {
    try {
        // 火山方舟模型配置（与标签提取共用）
        const VOLC_API_KEY = process.env.VOLC_API_KEY || '42c89676-7628-42bc-8aa4-bce7d596c2fe';
        const VOLC_API_ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';

        // 准备发送给模型的消息
        const messages = [
            {
                role: 'system',
                content: '你是一个专业的内容话题推荐助手。请根据提供的文章内容，提取3-5个最相关的热门话题。话题应该具体、有讨论价值，能够引发读者兴趣。请只返回话题，用英文逗号分隔，不要添加任何其他文本。'
            },
            {
                role: 'user',
                content: `内容: ${stripHtmlTags(content).substring(0, 1000)}...\n\n请提取3-5个相关话题:`
            }
        ];

        // 调用火山方舟模型
        const response = await axios.post(VOLC_API_ENDPOINT, {
            model: 'doubao-seed-1-6-lite-251015',
            messages,
            temperature: 0.3,
            max_tokens: 100
        }, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${VOLC_API_KEY}`
            }
        });

        // 处理模型返回的话题
        const topicText = response.data.choices[0]?.message?.content || '';
        const topics = topicText.split(',').map(topic => topic.trim()).filter(Boolean);

        // 确保返回3-5个话题
        if (topics.length < 3) {
            const commonTopics = ['技术讨论', '生活分享', '问题求助'];
            commonTopics.forEach(topic => {
                if (!topics.includes(topic) && topics.length < 5) {
                    topics.push(topic);
                }
            });
        }

        return topics.slice(0, 5);
    } catch (error) {
        console.error('提取话题失败:', error);
        // 失败时返回默认话题
        return ['技术讨论', '生活分享'];
    }
};

// 导出stripHtmlTags函数
export { stripHtmlTags };

// 保存文章标签
const savePostTags = async (postId, tags) => {
    try {
        const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:3001';
        // 在实际应用中，这里应该调用后端API保存标签
        console.log('保存文章标签:', postId, tags);
        return { success: true };
    } catch (error) {
        console.error('保存标签失败:', error);
        throw error;
    }
};

// 富文本编辑器草稿管理类
class DraftManager {
    constructor(userId, token, postId = null, onDraftContentLoaded) {
        this.userId = userId;
        this.token = token;
        this.postId = postId;
        this.onDraftContentLoaded = onDraftContentLoaded;
        this.editor = null; // 初始为null，等待编辑器初始化后设置
        this.saveInterval = null;
        this.lastSavedContent = '';
        this.isOnline = navigator.onLine;
        this.offlineChanges = [];
        this.lastSavedTime = null;
        this.version = '0';
        this.apiBase = 'http://localhost:3001';
        this.pendingContent = null; // 待设置的内容

        // 初始化
        this.init();
    }

    init() {
        // 绑定网络状态监听
        window.addEventListener('online', this.handleNetworkChange.bind(this, true));
        window.addEventListener('offline', this.handleNetworkChange.bind(this, false));

        // 设置自动保存定时器
        this.startAutoSave();

        // 页面关闭前保存
        window.addEventListener('beforeunload', this.handleBeforeUnload.bind(this));
    }

    // 设置编辑器实例
    setEditor(editorInstance) {
        this.editor = editorInstance;
        // 如果有等待设置的内容，现在可以设置了
        if (this.pendingContent && this.editor && typeof this.editor.setHtml === 'function') {
            try {
                this.editor.setHtml(this.pendingContent);
                this.lastSavedContent = this.pendingContent;
                this.pendingContent = null;
                console.log('延迟设置的草稿内容已应用到编辑器');
            } catch (error) {
                console.error('设置编辑器内容失败:', error);
            }
        }
    }

    // 开始自动保存
    startAutoSave() {
        // 每30秒自动保存
        this.saveInterval = setInterval(() => {
            this.saveDraft();
        }, 30000);
    }

    // 停止自动保存
    stopAutoSave() {
        if (this.saveInterval) {
            clearInterval(this.saveInterval);
            this.saveInterval = null;
        }
    }

    // 处理网络状态变化
    handleNetworkChange(isOnline) {
        this.isOnline = isOnline;

        if (isOnline) {
            console.log('网络已恢复，开始同步离线更改...');
            this.syncOfflineChanges();
        } else {
            console.log('网络已断开，将在本地保存更改');
        }
    }

    // 处理页面关闭
    handleBeforeUnload() {
        this.saveDraft(true);
    }

    // 加载草稿
    /**
 * 从云端加载草稿内容
 * 如果加载成功，更新版本号和最后保存时间，并尝试将内容设置到编辑器
 * 如果加载失败，尝试从本地存储恢复草稿
 * @throws {Error} 当HTTP请求失败或响应不成功时抛出错误
 */
async loadDraft() {
        try {
            const response = await fetch(`${this.apiBase}/drafts`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('加载草稿失败');

            const result = await response.json();

            if (result.success && result.data && result.data.content) {
                this.version = result.data.version || '0';
                this.lastSavedTime = new Date().toISOString();

                // 通知外部草稿已加载到内容
                if (this.onDraftContentLoaded) {
                    this.onDraftContentLoaded(result.data.content);
                }

                // 尝试设置到编辑器
                this.trySetEditorContent(result.data.content);
                console.log('草稿已从云端加载');
            }
        } catch (error) {
            console.error('加载云端草稿失败:', error);
            // 尝试从本地存储恢复
            this.restoreFromLocalStorage();
        }
    }

    // 尝试设置编辑器内容
    trySetEditorContent(content) {
        if (this.editor && typeof this.editor.setHtml === 'function') {
            try {
                this.editor.setHtml(content);
                this.lastSavedContent = content;
                console.log('草稿内容已应用到编辑器');
            } catch (error) {
                console.error('设置编辑器内容失败，将在编辑器初始化后重试:', error);
                this.pendingContent = content;
            }
        } else {
            // 编辑器还未初始化，保存内容等待初始化
            this.pendingContent = content;
            console.log('编辑器未初始化，内容已缓存等待设置');
        }
    }

    // 从本地存储恢复
    restoreFromLocalStorage() {
        try {
            const storedDraft = localStorage.getItem(`draft_${this.userId}`);
            if (storedDraft) {
                const draftData = JSON.parse(storedDraft);
                if (draftData.content) {
                    this.version = draftData.version || '0';

                    // 通知外部草稿已加载到内容
                    if (this.onDraftContentLoaded) {
                        this.onDraftContentLoaded(draftData.content);
                    }

                    // 尝试设置到编辑器
                    this.trySetEditorContent(draftData.content);
                    console.log('草稿已从本地存储加载');
                }
            }
        } catch (error) {
            console.error('从本地存储恢复草稿失败:', error);
        }
    }

    // 保存草稿
    async saveDraft(forceSave = false) {
        if (!this.editor || typeof this.editor.getHtml !== 'function') {
            return;
        }

        const currentContent = this.editor.getHtml();

        // 如果内容没变且不是强制保存，则跳过
        if (!forceSave && currentContent === this.lastSavedContent) {
            return;
        }

        const draftData = {
            content: currentContent,
            images: this.extractImages(currentContent),
            last_edited_at: new Date().toISOString(),
            post_id: this.postId
        };

        if (this.isOnline) {
            try {
                // 根据是否有postId决定使用POST还是PUT
                const method = this.postId ? 'PUT' : 'POST';
                const url = this.postId
                    ? `${this.apiBase}/drafts/${this.postId}`
                    : `${this.apiBase}/drafts`;

                const response = await fetch(url, {
                    method,
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(draftData)
                });

                const result = await response.json();

                if (result.success) {
                    this.lastSavedContent = currentContent;
                    this.lastSavedTime = new Date().toISOString();
                    this.version = result.data?.version || '0';

                    console.log('草稿已保存到云端');

                    // 同时保存到本地作为备份
                    this.saveToLocalStorage(draftData);
                }
            } catch (error) {
                console.error('保存草稿到云端失败:', error);
                // 保存到本地并记录为离线更改
                this.handleOfflineSave(draftData);
            }
        } else {
            // 离线状态，保存到本地
            this.handleOfflineSave(draftData);
        }
    }

    // 处理离线保存
    handleOfflineSave(draftData) {
        // 保存到本地存储
        this.saveToLocalStorage(draftData);

        // 记录离线更改
        this.offlineChanges.push({
            timestamp: new Date().toISOString(),
            ...draftData
        });

        // 限制离线更改记录数量
        if (this.offlineChanges.length > 50) {
            this.offlineChanges.shift();
        }

        console.log('草稿已保存到本地，等待网络恢复后同步');
    }

    // 同步离线更改
    async syncOfflineChanges() {
        if (this.offlineChanges.length === 0) return;

        try {
            const response = await fetch(`${this.apiBase}/drafts/batch`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ drafts: this.offlineChanges })
            });

            if (response.ok) {
                // 清空已同步的离线更改
                this.offlineChanges = [];
                console.log('离线更改已同步到云端');
            }
        } catch (error) {
            console.error('同步离线更改失败:', error);
        }
    }

    // 保存到本地存储
    saveToLocalStorage(draftData) {
        try {
            localStorage.setItem(`draft_${this.userId}`, JSON.stringify({
                ...draftData,
                version: this.version,
                saved_at: new Date().toISOString()
            }));
        } catch (error) {
            console.error('保存到本地存储失败:', error);
        }
    }

    // 从内容中提取图片URL
    extractImages(htmlContent) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlContent, 'text/html');
        const imgElements = doc.querySelectorAll('img');
        const imageUrls = [];

        imgElements.forEach(img => {
            if (img.src) {
                imageUrls.push(img.src);
            }
        });

        return imageUrls;
    }

    // 销毁实例，清理资源
    destroy() {
        this.stopAutoSave();
        window.removeEventListener('online', this.handleNetworkChange);
        window.removeEventListener('offline', this.handleNetworkChange);
        window.removeEventListener('beforeunload', this.handleBeforeUnload);

        // 保存最终版本
        if (this.editor && typeof this.editor.getHtml === 'function') {
            this.saveDraft(true);
        }

        console.log('草稿管理器已销毁');
    }
}

export default function Publish() {
    const [editor, setEditor] = useState(null);
    const [html, setHtml] = useState('');
    const [images, setImages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [postId, setPostId] = useState(null);
    const [draftManager, setDraftManager] = useState(null);
    const [draftContent, setDraftContent] = useState('');
    const navigate = useNavigate();
    const params = useParams();
    const isMountedRef = useRef(true);
    const editorReadyRef = useRef(false);

    // 检查是否是编辑模式
    useEffect(() => {
        isMountedRef.current = true;

        // 将loadPostForEdit函数移到useEffect内部
        const loadPostForEdit = async (id) => {
            setLoading(true);
            try {
                const result = await getPostDetail(id);
                setLoading(false);
                // 增强健壮性，支持多种可能的数据结构
                let post = null;
                if (result?.data?.data) {
                    post = result.data.data;
                } else if (result?.data) {
                    post = result.data;
                } else if (result) {
                    post = result;
                }

                if (!post) {
                    throw new Error('未找到文章数据');
                }

                // 检查是否是当前用户发布的文章（简化实现）
                const currentUsername = localStorage.getItem('username');
                if (post.author === currentUsername) {
                    // 设置富文本内容
                    if (isMountedRef.current || true) {
                        setHtml(post.content || '');
                        // 安全地处理图片数据，防止map报错
                        if (Array.isArray(post.images) && post.images.length > 0) {
                            // 将图片URL转换为ImageUploader需要的格式
                            setImages(post.images.map(url => ({ url })));
                        } else {
                            // 如果没有图片或图片格式不正确，设置为空数组
                            setImages([]);
                        }
                    }
                } else {
                    alert('无权编辑此文章');
                    navigate('/');
                }
            } catch (error) {
                console.error('加载文章失败:', error);
                if (isMountedRef.current) {
                    alert('加载文章失败: ' + (error?.message || '未知错误'));
                }
            } finally {
                if (isMountedRef.current) {
                    setLoading(false);
                }
            }
        };

        // 从路由参数中获取编辑ID和话题
        const searchParams = new URLSearchParams(window.location.search);
        const editId = params.editId || searchParams.get('editId');
        const topic = searchParams.get('topic');

        if (editId) {
            setIsEditing(true);
            setPostId(Number(editId));
            // 正确处理Promise
            (async () => {
                await loadPostForEdit(Number(editId));
            })();
        } else if (topic) {
            // 如果有话题参数，自动填充到编辑器
            setHtml(`#${decodeURIComponent(topic)}\n\n`);
        }

        return () => {
            isMountedRef.current = false;
        };
    }, [params, navigate]);

    // 初始化草稿管理器
    useEffect(() => {
        if (localStorage.getItem('token')&&!new URLSearchParams(window.location.search).get('editId')) {
            const userId = localStorage.getItem('userId') || localStorage.getItem('username');
            const token = localStorage.getItem('token');

            if (userId && token && !isEditing) { // 只有在非编辑模式下才加载草稿
                const manager = new DraftManager(
                    userId,
                    token,
                    postId || null,
                    (content) => {
                        // 当草稿加载完成后更新draftContent状态
                        if (isMountedRef.current) {
                            setDraftContent(content);
                        }
                    }
                );

                setDraftManager(manager);

                // 加载草稿
                manager.loadDraft();
            }
        }
    }, [postId, isEditing]);

    // 当编辑器初始化完成后，设置到草稿管理器
    useEffect(() => {
        if (editor && draftManager) {
            editorReadyRef.current = true;
            draftManager.setEditor(editor);

            // 如果有草稿内容且是非编辑模式，应用到编辑器
            if (draftContent && !isEditing) {
                try {
                    editor.setHtml(draftContent);
                } catch (error) {
                    console.error('应用草稿内容到编辑器失败:', error);
                }
            }
        }
    }, [editor, draftManager, draftContent, isEditing]);

    // 销毁编辑器实例和草稿管理器，避免内存泄漏
    useEffect(() => {
        return () => {
            isMountedRef.current = false;

            // 销毁草稿管理器
            if (draftManager) {
                draftManager.destroy();
            }

            // 销毁编辑器
            if (editor) {
                editor.destroy();
            }
        };
    }, [editor, draftManager]);

    // 编辑器配置选项
    const editorConfig = {
        placeholder: '分享新鲜事...',
        scroll: false,
        // 限制内容长度
        maxLength: 2000,
        // 自定义菜单配置
        toolbarConfig: {
            // 可根据需要配置工具栏
            excludeKeys: ['header1', 'header2', 'header3', 'blockquote', 'codeBlock', 'divider']
        },
        // 上传图片配置
        MENU_CONF: {
            uploadImage: {
                // 自定义上传函数
                async customUpload(file, insertFn) {
                    try {
                        const result = await uploadFile(file);
                        // 更灵活地处理不同的返回格式
                        if (result && typeof result === 'object') {
                            // 检查多种可能的URL路径
                            const imageUrl = result.url ||
                                result.data?.url ||
                                result.path ||
                                result.data?.path;

                            if (imageUrl) {
                                // 将图片插入到编辑器
                                insertFn(imageUrl);
                                return;
                            }
                        }

                        // 回退到本地预览
                        const reader = new FileReader();
                        reader.onload = (e) => {
                            insertFn(e.target.result);
                        };
                        reader.readAsDataURL(file);
                    } catch (error) {
                        console.error('上传图片失败:', error);
                    }
                }
            }
        }
    };

    const handleSubmit = async () => {
        if (!html.trim()) {
            alert('请输入内容');
            return;
        }

        setLoading(true);
        try {
            // 提取文章标签
            console.log('正在提取文章标签...');
            const tags = await extractTagsFromContent(html);
            console.log('提取的标签:', tags);

            const postData = {
                content: html,  // 保存HTML格式的内容
                images: images.map(img => img.url),
                tags: tags // 添加标签字段
            };

            if (isEditing && postId) {
                // 编辑模式
                const result = await updatePost(postId, postData);
                // 更灵活地检查成功状态
                if (result?.success || result?.data?.success === true) {
                    // 保存标签
                    await savePostTags(postId, tags);

                    // 提交成功后，删除对应的草稿
                    if (draftManager) {
                        draftManager.destroy();
                    }
                    alert('编辑成功，已自动提取标签');
                    navigate(`/detail/${postId}`);
                } else {
                    alert(result?.message || result?.data?.message || '编辑失败');
                }
            } else {
                // 发布模式
                const result = await createPost(postData);
                // 更灵活地检查成功状态
                if (result?.success || result?.data?.success === true) {
                    // 获取新发布文章的ID并保存标签
                    const newPostId = result?.data?.id || result?.id;
                    if (newPostId) {
                        await savePostTags(newPostId, tags);
                    }

                    // 发布成功后，删除对应的草稿
                    if (draftManager) {
                        draftManager.destroy();
                    }
                    // 同时清除本地存储的草稿
                    const userId = localStorage.getItem('userId') || localStorage.getItem('username');
                    if (userId) {
                        localStorage.removeItem(`draft_${userId}`);
                    }
                    alert('发布成功，已自动提取标签');
                    navigate('/');
                } else {
                    // 显示更详细的错误信息
                    alert(result?.message || result?.data?.message || '发布失败');
                }
            }
        } catch (error) {
            // 错误处理更完善，显示具体错误信息
            const errorMessage = error?.message || error?.data?.message || (isEditing ? '编辑失败' : '发布失败');
            alert(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        // 提醒用户是否保存草稿
        if (html.trim() && draftManager) {
            draftManager.saveDraft(true);
        }
        navigate('/');
    };

    // 使用真实的文件上传函数，替代模拟上传
    const handleUpload = async (file) => {
        try {
            // 获取真实的文件对象
            const fileToUpload = file.file || file;

            // 调用真实的上传接口
            const result = await uploadFile(fileToUpload);

            // 更灵活地处理不同的返回格式
            if (result && typeof result === 'object') {
                // 检查多种可能的URL路径
                const imageUrl = result.url ||
                    result.data?.url ||
                    result.path ||
                    result.data?.path;

                if (imageUrl) {
                    return { url: imageUrl };
                }
            }

            console.error('上传成功但未返回有效的图片URL');
            throw new Error('无效的返回数据');
        } catch (error) {
            // 使用FileReader替代URL.createObjectURL，生成更可靠的Data URL
            if (file.file || file) {
                const fallbackFile = file.file || file;
                if (fallbackFile instanceof Blob || fallbackFile instanceof File) {
                    console.log('使用FileReader生成预览图片');
                    return new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = (e) => {
                            resolve({ url: e.target.result });
                        };
                        reader.onerror = () => {
                            reject(new Error('无法读取图片文件'));
                        };
                        reader.readAsDataURL(fallbackFile);
                    });
                }
            }
            throw error;
        }
    };

    return (
        <div className="publish-container" style={{ minHeight: '100vh', backgroundColor: '#f5f5f5' }}>
            {/* 自定义导航栏 */}
            <div style={{
                height: '44px',
                backgroundColor: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: '16px',
                borderBottom: '1px solid #eee',
                position: 'sticky',
                top: 0,
                zIndex: 10
            }}>
                <button
                    onClick={handleCancel}
                    style={{ border: 'none', background: 'none', fontSize: '16px', cursor: 'pointer' }}
                >
                    取消
                </button>
                <span style={{ fontSize: '16px', fontWeight: 'bold' }}>
          {isEditing ? '编辑内容' : '发布内容'}
        </span>
                <div style={{ width: '50px' }}></div>
            </div>

            <div style={{ padding: '16px', backgroundColor: 'white', marginTop: '10px' }}>
                {/* 富文本编辑器 */}
                <div style={{ border: '1px solid #f0f0f0', borderRadius: '8px', marginBottom: '16px' }}>
                    <Toolbar
                        editor={editor}
                        defaultConfig={editorConfig.toolbarConfig}
                        mode="simple"
                    />
                    <Editor
                        defaultConfig={editorConfig}
                        value={html}
                        onChange={(editorInstance) => {
                            const newHtml = editorInstance.getHtml();
                            setHtml(newHtml);
                        }}
                        onCreated={setEditor}
                        style={{ minHeight: '300px' }} // 增加最小高度，避免modal定位问题
                    />
                </div>

                {/* 为ImageUploader添加必需的upload属性 */}
                <div style={{ marginBottom: '20px' }}>
                    <ImageUploader
                        value={images}
                        onChange={(files) => setImages(files)}
                        upload={handleUpload}
                        multiple
                        maxCount={9}
                        accept={'image/*'}
                    />
                </div>

                {/* 使用wrapper div添加margin */}
                <div>
                    <Button
                        block
                        onClick={handleSubmit}
                        loading={loading}
                        color="primary"
                    >
                        {isEditing ? '保存修改' : '发布'}
                    </Button>
                </div>
            </div>
        </div>
    );
}