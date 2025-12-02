import React, { useMemo, memo } from 'react';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

// 启用插件
// 移动到模块作用域以避免重复初始化
if (!dayjs.tz) {
    dayjs.extend(utc);
    dayjs.extend(timezone);
}

// 使用正则表达式替代DOM操作，提高HTML解析性能
const stripHtmlTags = (html) => {
    if (!html) return '';
    // 使用正则表达式移除HTML标签
    return html.replace(/<[^>]*>/g, '');
};

// 使用React.memo包装组件，避免不必要的重渲染
const PostItem = memo(({ post, onClick }) => {
    // 使用useMemo缓存计算结果，避免每次渲染重新计算
    const avatarText = useMemo(() => {
        return (post.author || '用')[0];
    }, [post.author]);

    // 缓存格式化时间
    const formattedTime = useMemo(() => {
        // 缓存时区信息
        const cachedTimezone = localStorage.getItem('cachedTimezone');
        const tz = cachedTimezone || dayjs.tz.guess();

        if (!cachedTimezone) {
            localStorage.setItem('cachedTimezone', tz);
        }

        return dayjs(post.created_at).tz(tz).format('MM-DD HH:mm');
    }, [post.created_at]);

    // 缓存内容预览
    const contentPreview = useMemo(() => {
        if (!post.content) return '暂无内容';

        // 判断是否是HTML格式
        const isHTML = post.content.startsWith('<');
        let previewText = post.content;

        if (isHTML) {
            // 使用优化的HTML标签移除函数
            previewText = stripHtmlTags(post.content);
        }

        // 截取预览文本
        return previewText.length > 100
            ? `${previewText.substring(0, 100)}...`
            : previewText;
    }, [post.content]);

    // 缓存图片数据
    const displayImages = useMemo(() => {
        return post.images && post.images.length > 0 ? post.images.slice(0, 3) : [];
    }, [post.images]);

    const hasMoreImages = useMemo(() => {
        return post.images && post.images.length > 3;
    }, [post.images]);

    // 处理图片加载错误
    const handleImageError = (e) => {
        e.target.style.display = 'none';
    };

    // 处理图片加载完成
    const handleImageLoad = (e) => {
        e.target.style.opacity = '1';
    };

    return (
        <div
            className="post-item"
            onClick={onClick}
            style={{
                backgroundColor: 'white',
                borderRadius: '8px',
                padding: '12px',
                marginBottom: '12px',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                // 添加CSS硬件加速
                transform: 'translateZ(0)',
                willChange: 'transform',
                cursor: 'pointer'
            }}
        >
            {/* 作者信息和时间 */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                marginBottom: '12px'
            }}>
                {/* 头像 */}
                <div
                    style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        backgroundColor: '#1677ff',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '18px',
                        fontWeight: 'bold',
                        marginRight: '12px',
                        // 添加CSS硬件加速
                        transform: 'translateZ(0)',
                        willChange: 'transform'
                    }}
                >
                    {avatarText}
                </div>

                {/* 作者信息 */}
                <div>
                    <div className="author-name" style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                        {post.author || '未知用户'}
                    </div>
                    <div className="post-time" style={{ fontSize: '12px', color: '#666' }}>
                        {formattedTime}
                    </div>
                </div>
            </div>

            {/* 文章内容预览 */}
            <div className="post-content-preview" style={{
                marginBottom: '12px',
                fontSize: '14px',
                lineHeight: '1.5',
                wordBreak: 'break-word',
                // 优化文本渲染
                textRendering: 'optimizeLegibility',
                WebkitFontSmoothing: 'antialiased'
            }}>
                {contentPreview}
            </div>

            {/* 图片预览 - 添加懒加载和性能优化 */}
            {displayImages.length > 0 && (
                <div className="post-images-preview" style={{
                    display: 'flex',
                    flexWrap: 'wrap'
                }}>
                    {displayImages.map((img, index) => (
                        <img
                            key={index}
                            src={img}
                            // 使用数据URI作为占位符
                            data-src={img}
                            style={{
                                width: '100px',
                                height: '100px',
                                objectFit: 'cover',
                                marginRight: '8px',
                                marginBottom: '8px',
                                opacity: '0', // 初始不可见
                                transition: 'opacity 0.3s ease',
                                // 添加CSS硬件加速
                                transform: 'translateZ(0)',
                                willChange: 'opacity'
                            }}
                            alt={`图片${index + 1}`}
                            onError={handleImageError}
                            onLoad={handleImageLoad}
                            loading="lazy" // 原生懒加载
                        />
                    ))}
                    {hasMoreImages && (
                        <div className="image-count" style={{
                            width: '100px',
                            height: '100px',
                            backgroundColor: '#f0f0f0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '18px',
                            fontWeight: 'bold',
                            color: '#666',
                            // 添加CSS硬件加速
                            transform: 'translateZ(0)',
                            willChange: 'transform'
                        }}>
                            +{post.images.length - 3}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
});

// 添加自定义比较函数，进一步优化重渲染
PostItem.displayName = 'PostItem';

// 添加图片懒加载初始化
if (typeof window !== 'undefined') {
    // 图片懒加载实现
    const lazyLoadImages = () => {
        const lazyImages = document.querySelectorAll('img[data-src]');
        const imageObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.src = img.dataset.src;
                    img.removeAttribute('data-src');
                    imageObserver.unobserve(img);
                }
            });
        });

        lazyImages.forEach(img => imageObserver.observe(img));

        return imageObserver;
    };

    // 初始加载时执行
    let observer;
    const initLazyLoad = () => {
        if (observer) observer.disconnect();
        observer = lazyLoadImages();
    };

    // 在组件挂载后初始化
    if (document.readyState === 'complete') {
        initLazyLoad();
    } else {
        window.addEventListener('load', initLazyLoad);
    }

    // 清理
    const cleanup = () => {
        if (observer) observer.disconnect();
        window.removeEventListener('load', initLazyLoad);
    };

    // 在适当的时候清理（这里简化处理）
    window.addEventListener('beforeunload', cleanup);
}

export default PostItem;