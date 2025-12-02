import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from 'antd-mobile';
import PostItem from '../components/PostItem';
import { getPosts, getPopularTags } from '../services/post';
import { logout } from '../services/auth';

function Home() {
    const navigate = useNavigate();
    const [posts, setPosts] = useState([]);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [error, setError] = useState(null);
    const [popularTopics, setPopularTopics] = useState([]);
    const [topicsLoading, setTopicsLoading] = useState(false);
    const loaderRef = useRef(null);
    const touchStartY = useRef(0);
    const refreshDistance = useRef(80);
    const refreshTriggered = useRef(false);

    // 加载热门话题
    const loadPopularTopics = async () => {
        setTopicsLoading(true);
        try {
            // 尝试使用已有的getPopularTags方法获取热门标签作为话题
            const topics = await getPopularTags();
            // 确保返回的是字符串数组，处理可能的对象数组
            const processedTopics = topics.map(topic =>
                typeof topic === 'object' && topic.tag ? topic.tag : topic
            );
            setPopularTopics(processedTopics.slice(0, 8)); // 最多显示8个热门话题
        } catch (error) {
            console.error('加载热门话题失败:', error);
            // 使用默认话题
            setPopularTopics(['技术讨论', '生活分享', '问题求助', '经验交流', '行业动态', '学习心得']);
        } finally {
            setTopicsLoading(false);
        }
    };

    // 检查用户登录状态
    useEffect(() => {
        const checkLogin = () => {
            const token = localStorage.getItem('token');
            setIsLoggedIn(!!token);
        };

        checkLogin();
        // 监听storage变化，确保多标签页间的登录状态同步
        window.addEventListener('storage', checkLogin);
        return () => window.removeEventListener('storage', checkLogin);
    }, []);

    // 初始加载时获取热门话题
    useEffect(() => {
        loadPopularTopics();
    }, []);

    // 加载文章列表
    const loadPosts = useCallback(async () => {
        if (loading || !hasMore) return;

        setLoading(true);
        setError(null);
        try {
            const res = await getPosts({ page });

            // 更灵活的数据格式处理
            let newPosts = [];

            newPosts = res.data.posts

            if (newPosts.length > 0) {
                // 使用函数式更新获取最新的posts状态，避免依赖posts变量
                setPosts(prev => {
                    // 过滤掉可能存在的重复数据
                    const existingIds = new Set(prev.map(post => post.id));
                    const uniqueNewPosts = newPosts.filter(post => !existingIds.has(post.id));
                    return [...prev, ...uniqueNewPosts];
                });
                setPage(prev => prev + 1);
                setHasMore(newPosts.length === 10); // 假设每页10条数据
            } else {
                setHasMore(false);
            }
        } catch (error) {
            console.error('加载文章失败:', error);
            setError('加载文章失败，请稍后重试');
        } finally {
            setLoading(false);
        }
    }, [page, loading, hasMore]);

    // 刷新文章列表
    const refreshPosts = useCallback(async () => {
        if (refreshing) return;

        setRefreshing(true);
        setError(null);
        try {
            const res = await getPosts({ page: 1 });

            // 更灵活的数据格式处理
            let newPosts = [];
            if (Array.isArray(res)) {
                newPosts = res;
            } else if (Array.isArray(res.data)) {
                newPosts = res.data;
            } else if (res.data && Array.isArray(res.data.data)) {
                newPosts = res.data.data;
            }

            setPosts(newPosts);
            setPage(2);
            setHasMore(newPosts.length === 10); // 假设每页10条数据
        } catch (error) {
            console.error('刷新失败:', error);
            setError('刷新失败，请稍后重试');
        } finally {
            setRefreshing(false);
            refreshTriggered.current = false;
        }
    }, [refreshing]);

    // 初始加载 - 使用ref标记避免重复调用
    const initialLoadRef = useRef(false);
    useEffect(() => {
        if (!initialLoadRef.current) {
            initialLoadRef.current = true;
            loadPosts();
        }
    }, [loadPosts]);

    // 监听滚动实现无限加载 - 修复ESLint错误
    useEffect(() => {
        // 复制ref到effect内部变量
        const currentLoaderRef = loaderRef.current;

        // 只有在初始加载完成后才开始观察
        if (posts.length > 0 || !hasMore) {
            const observer = new IntersectionObserver(
                (entries) => {
                    if (entries[0].isIntersecting && !loading && hasMore) {
                        loadPosts();
                    }
                },
                { threshold: 0.1 }
            );

            if (currentLoaderRef) {
                observer.observe(currentLoaderRef);
            }

            return () => {
                if (currentLoaderRef) {
                    observer.unobserve(currentLoaderRef);
                }
            };
        }
    }, [loading, hasMore, loadPosts, posts.length]);

    // 处理点击文章进入详情页
    const handlePostClick = (id) => {
        navigate(`/detail/${id}`);
    };

    // 处理话题点击
    const handleTopicClick = (topic) => {
        navigate({
            pathname: '/publish',
            search: `?topic=${encodeURIComponent(topic)}`
        });
    };

    // 下拉刷新事件处理
    const handleTouchStart = (e) => {
        touchStartY.current = e.touches[0].clientY;
    };

    const handleTouchMove = (e) => {
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
        const currentY = e.touches[0].clientY;
        const diff = currentY - touchStartY.current;

        // 只有在页面顶部且下拉距离足够时才触发刷新
        if (scrollTop <= 0 && diff > refreshDistance.current && !refreshTriggered.current && !refreshing) {
            refreshTriggered.current = true;
            refreshPosts();
        }
    };

    // 处理退出登录
    const handleLogout = () => {
        logout();
        setIsLoggedIn(false);
        setShowUserMenu(false);
        alert('已退出登录');
        // 刷新页面以更新状态
        refreshPosts();
    };

    // 跳转到发布页面
    const handlePublish = () => {
        if (!isLoggedIn) {
            alert('请先登录');
            navigate('/login');
            return;
        }
        navigate('/publish');
    };

    // 跳转到登录页面
    const handleLogin = () => {
        navigate('/login');
    };

    return (
        <div
            className="home-container"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            style={{
                minHeight: '100vh',
                backgroundColor: '#f5f5f5',
                paddingTop: '10px',
                paddingBottom: '20px'
            }}
        >
            {/* 头部导航 */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingHorizontal: '16px',
                marginBottom: '16px'
            }}>
                <h1 style={{
                    fontSize: '20px',
                    fontWeight: 'bold',
                    color: '#333',
                    margin: 0
                }}>
                    新闻列表
                </h1>

                <div style={{ position: 'relative' }}>
                    {isLoggedIn ? (
                        <>
                            {/* 用户头像按钮 */}
                            <div
                                onClick={() => setShowUserMenu(!showUserMenu)}
                                style={{
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '50%',
                                    backgroundColor: '#1677ff',
                                    color: 'white',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '16px',
                                    fontWeight: 'bold',
                                    cursor: 'pointer'
                                }}
                            >
                                {localStorage.getItem('username')?.[0] || '用'}
                            </div>

                            {/* 用户菜单 */}
                            {showUserMenu && (
                                <div style={{
                                    position: 'absolute',
                                    top: '45px',
                                    right: 0,
                                    backgroundColor: 'white',
                                    borderRadius: '8px',
                                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
                                    overflow: 'hidden',
                                    zIndex: 1000,
                                    minWidth: '120px'
                                }}>
                                    <Button
                                        block
                                        onClick={handlePublish}
                                        style={{ margin: '8px' }}
                                        color="primary"
                                    >
                                        发布内容
                                    </Button>
                                    <Button
                                        block
                                        onClick={handleLogout}
                                        style={{ margin: '8px' }}
                                        color="danger"
                                    >
                                        退出登录
                                    </Button>
                                </div>
                            )}
                        </>
                    ) : (
                        <Button
                            size="sm"
                            color="primary"
                            onClick={handleLogin}
                        >
                            登录
                        </Button>
                    )}
                </div>
            </div>

            {/* 热门话题区域 */}
            <div style={{ padding: '16px', backgroundColor: 'white', marginBottom: '10px' }}>
                <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '12px' }}>热门话题</div>
                {topicsLoading ? (
                    <div style={{ fontSize: '14px', color: '#999', textAlign: 'center', padding: '10px' }}>加载中...</div>
                ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                        {popularTopics.map((topic, index) => (
                            <span
                                key={index}
                                onClick={() => handleTopicClick(typeof topic === 'object' ? topic.tag : topic)}
                                style={{
                                    display: 'inline-block',
                                    padding: '4px 12px',
                                    marginRight: '10px',
                                    marginBottom: '10px',
                                    backgroundColor: '#f0f9ff',
                                    border: '1px solid #91d5ff',
                                    borderRadius: '16px',
                                    fontSize: '13px',
                                    color: '#1890ff',
                                    cursor: 'pointer'
                                }}
                            >
                                #{typeof topic === 'object' ? topic.tag : topic}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {error && (
                <div style={{
                    textAlign: 'center',
                    padding: '10px',
                    color: '#ff4d4f',
                    backgroundColor: '#fff2f0',
                    marginHorizontal: '16px',
                    borderRadius: '4px',
                    marginBottom: '16px'
                }}>
                    {error}
                    <Button
                        size="sm"
                        onClick={refreshPosts}
                        style={{ marginLeft: '8px' }}
                    >
                        重试
                    </Button>
                </div>
            )}

            {refreshing && (
                <div style={{
                    textAlign: 'center',
                    padding: '10px',
                    color: '#1677ff'
                }}>
                    刷新中...
                </div>
            )}

            <div className="news-list" style={{ paddingHorizontal: '12px' }}>
                {posts.map(post => (
                    <PostItem
                        key={post.id}
                        post={post}
                        onClick={() => handlePostClick(post.id)}
                    />
                ))}

                {/* 无限加载触发点 */}
                <div ref={loaderRef} style={{ height: '20px' }}>
                    {loading && (
                        <div style={{
                            textAlign: 'center',
                            padding: '10px',
                            color: '#666'
                        }}>
                            加载中...
                        </div>
                    )}

                    {!hasMore && posts.length > 0 && (
                        <div style={{
                            textAlign: 'center',
                            padding: '10px',
                            color: '#999'
                        }}>
                            没有更多内容了
                        </div>
                    )}

                    {posts.length === 0 && !loading && (
                        <div style={{
                            textAlign: 'center',
                            padding: '40px 10px',
                            color: '#999'
                        }}>
                            暂无内容
                        </div>
                    )}
                </div>
            </div>

            {/* 浮动发布按钮 - 仅在登录状态显示 */}
            {isLoggedIn && (
                <div
                    style={{
                        position: 'fixed',
                        bottom: '20px',
                        right: '20px',
                        zIndex: 100
                    }}>
                    <Button
                        onClick={handlePublish}
                        style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '50%',
                            boxShadow: '0 2px 8px rgba(22, 119, 255, 0.3)'
                        }}
                        color="primary"
                    >
                        +
                    </Button>
                </div>
            )}
        </div>
    );
}

export default Home;