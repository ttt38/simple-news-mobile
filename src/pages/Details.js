import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from 'antd-mobile';
import dayjs from 'dayjs';
import { getPostDetail } from '../services/post';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

// 导入AI话题提取功能
import { extractTopicsFromContent, stripHtmlTags } from './Publish';

export default function Detail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [post, setPost] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthor, setIsAuthor] = useState(false);
    const [similarPosts, setSimilarPosts] = useState([]);
    const [relatedTopics, setRelatedTopics] = useState([]);
    const [topicsLoading, setTopicsLoading] = useState(false);

    useEffect(() => {
        const fetchDetail = async () => {
            try {
                const result = await getPostDetail(id);
                // 修正数据获取逻辑，支持直接获取或嵌套在data中
                const postData = result?.data || result;
                setPost(postData);

                // 检查当前用户是否是文章作者
                const currentUsername = localStorage.getItem('username');
                if (currentUsername && postData.author === currentUsername) {
                    setIsAuthor(true);
                }

                // 从文章详情中获取相似文章
                if (postData.similar_posts && postData.similar_posts.length > 0) {
                    setSimilarPosts(postData.similar_posts);
                }

                // 提取相关话题
                setTopicsLoading(true);
                const topics = await extractTopicsFromContent(postData.content || '');
                setRelatedTopics(topics);
            } catch (error) {
                console.error('加载详情失败:', error);
            } finally {
                setLoading(false);
                setTopicsLoading(false);
            }
        };
        fetchDetail();
    }, [id]);

    dayjs.extend(utc);
    dayjs.extend(timezone);

    const handleEdit = () => {
        // 跳转到编辑页面
        navigate(`/publish?editId=${id}`);
    };

    const handleBack = () => {
        navigate('/')
    };

    const handleSimilarPostClick = (postId) => {
        // 跳转到相似文章详情页
        navigate(`/detail/${postId}`);
    };

    // 处理话题点击，跳转到发布页面并填充话题
    const handleTopicClick = (topic) => {
        navigate({
            pathname: '/publish',
            search: `?topic=${encodeURIComponent(topic)}`
        });
    };

    // 自定义加载状态
    if (loading) return (
        <div style={{ padding: '16px' }}>
            <div style={{ height: '44px', backgroundColor: '#f5f5f5', borderRadius: '4px', marginBottom: '16px' }}></div>
            <div style={{ height: '16px', backgroundColor: '#f5f5f5', borderRadius: '4px', marginBottom: '8px', width: '60%' }}></div>
            <div style={{ height: '16px', backgroundColor: '#f5f5f5', borderRadius: '4px', marginBottom: '8px' }}></div>
            <div style={{ height: '16px', backgroundColor: '#f5f5f5', borderRadius: '4px', width: '80%' }}></div>
        </div>
    );

    if (!post) return (
        <div style={{ padding: '16px', textAlign: 'center' }}>
            文章不存在
        </div>
    );

    // 判断内容是否为HTML格式
    const isHTML = post.content && post.content.startsWith('<');

    return (
        <div className="detail-container" style={{ minHeight: '100vh', backgroundColor: '#f5f5f5' }}>
            {/* 自定义导航栏，避免使用可能弃用的NavBar组件 */}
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
                    onClick={handleBack}
                    style={{
                        border: 'none',
                        background: 'none',
                        fontSize: '16px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center'
                    }}
                >
                    &lt; 返回
                </button>
                <span style={{ fontSize: '16px', fontWeight: 'bold' }}>文章详情</span>
                {isAuthor && (
                    <Button
                        size="sm"
                        onClick={handleEdit}
                        style={{ minWidth: '50px' }}
                    >
                        编辑
                    </Button>
                )}
                {!isAuthor && <div style={{ width: '50px' }}></div>}
            </div>

            <div style={{ padding: '16px', backgroundColor: 'white', marginTop: '10px' }}>
                <div className="post-header">
                    <div className="author" style={{ fontSize: '16px', fontWeight: 'bold' }}>
                        {post.author}
                    </div>
                    <div className="time" style={{ fontSize: '12px', color: '#999', marginTop: '4px' }}>
                        {dayjs(post.createTime).tz(dayjs.tz.guess()).format('YYYY-MM-DD HH:mm:ss')}
                    </div>
                </div>

                {/* 显示文章标签 */}
                {post.tags && post.tags.length > 0 && (
                    <div className="post-tags" style={{ marginTop: '12px' }}>
                        {post.tags.map((tag, index) => (
                            <span
                                key={index}
                                style={{
                                    display: 'inline-block',
                                    padding: '2px 8px',
                                    marginRight: '8px',
                                    marginBottom: '8px',
                                    backgroundColor: '#f0f0f0',
                                    borderRadius: '12px',
                                    fontSize: '12px',
                                    color: '#666'
                                }}
                            >
                                {tag}
                            </span>
                        ))}
                    </div>
                )}

                {/* 显示相关话题 */}
                <div className="post-topics" style={{ marginTop: '12px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '8px' }}>相关话题</div>
                    {topicsLoading ? (
                        <div style={{ fontSize: '12px', color: '#999' }}>加载中...</div>
                    ) : relatedTopics.length > 0 ? (
                        relatedTopics.map((topic, index) => (
                            <span
                                key={index}
                                onClick={() => handleTopicClick(typeof topic === 'object' ? topic.tag : topic)}
                                style={{
                                    display: 'inline-block',
                                    padding: '4px 12px',
                                    marginRight: '8px',
                                    marginBottom: '8px',
                                    backgroundColor: '#e6f7ff',
                                    border: '1px solid #91d5ff',
                                    borderRadius: '16px',
                                    fontSize: '12px',
                                    color: '#1890ff',
                                    cursor: 'pointer'
                                }}
                            >
                               #{typeof topic === 'object' ? topic.tag : topic}
                            </span>
                        ))
                    ) : (
                        <div style={{ fontSize: '12px', color: '#999' }}>暂无相关话题</div>
                    )}
                </div>

                <div className="post-content" style={{
                    fontSize: '16px',
                    lineHeight: '1.6',
                    marginTop: '16px',
                    wordBreak: 'break-word'
                }}>
                    {/* 根据内容类型选择不同的渲染方式 */}
                    {isHTML ? (
                        <div dangerouslySetInnerHTML={{ __html: post.content }} />
                    ) : (
                        <div style={{ whiteSpace: 'pre-wrap' }}>{post.content}</div>
                    )}
                </div>

                {post.images && post.images.length > 0 && (
                    <div className="post-images" style={{ marginTop: '16px' }}>
                        {post.images.map((img, index) => (
                            <img
                                key={index}
                                src={img}
                                alt={`图片${index + 1}`}
                                style={{
                                    width: '100%',
                                    marginBottom: '8px',
                                    borderRadius: '8px'
                                }}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* 相似文章推荐区域 */}
            {similarPosts.length > 0 && (
                <div style={{ padding: '16px', backgroundColor: 'white', marginTop: '10px', marginBottom: '20px' }}>
                    <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '12px' }}>
                        推荐阅读
                    </div>
                    {similarPosts.map((similarPost) => (
                        <div
                            key={similarPost._id || similarPost.id}
                            onClick={() => handleSimilarPostClick(similarPost._id || similarPost.id)}
                            style={{
                                padding: '12px 0',
                                borderBottom: '1px solid #f0f0f0',
                                cursor: 'pointer'
                            }}
                        >
                            <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>
                                {similarPost.title || (
                                    similarPost.content ? (
                                        // 处理HTML标签内容，提取纯文本或设置最大长度
                                        similarPost.content.startsWith('<') ?
                                            similarPost.content.replace(/<[^>]*>/g, '').substring(0, 50) + '...' :
                                            similarPost.content.substring(0, 50) + '...'
                                    ) : '无标题'
                                )}
                            </div>
                            <div style={{ fontSize: '12px', color: '#999', display: 'flex', justifyContent: 'space-between' }}>
                                <span>{similarPost.author}</span>
                                <span>{dayjs(similarPost.createTime).format('MM-DD')}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
