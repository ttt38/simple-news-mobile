const db = require('../config/database');
const AIService = require('../services/aiService');

class PostController {
    // 创建文章 - 添加标签支持
    static async createPost(req, res) {
        try {
            const { content, images,createTime, tags: providedTags } = req.body;
            const author = req.user.username;

            // 验证内容
            if (!content) {
                return res.status(400).json({
                    success: false,
                    message: '文章内容不能为空'
                });
            }

            // 如果没有提供标签，使用AI提取
            let tags = providedTags;
            if (!tags || !Array.isArray(tags) || tags.length === 0) {
                console.log('使用AI提取文章标签...');
                tags = await AIService.extractTagsFromContent(content);
                console.log('AI提取的标签:', tags);
            }

            // 保存文章到数据库
            db.run(
                'INSERT INTO posts (author, content, images, tags,created_at) VALUES (?, ?, ?, ?, ?)',
                [author, content, JSON.stringify(images || []), JSON.stringify(tags),createTime],
                function(err) {
                    if (err) {
                        console.error('创建文章失败:', err);
                        return res.status(500).json({
                            success: false,
                            message: '创建文章失败',
                            error: process.env.NODE_ENV === 'development' ? err.message : undefined
                        });
                    }

                    res.json({
                        success: true,
                        data: {
                            id: this.lastID,
                            author,
                            content,
                            images: images || [],
                            tags,
                            created_at: createTime
                        },
                        message: '文章发布成功'
                    });
                }
            );
        } catch (error) {
            console.error('创建文章时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // 更新文章 - 添加标签支持
    static async updatePost(req, res) {
        try {
            const { id } = req.params;
            const { content, images, tags: providedTags } = req.body;
            const author = req.user.username;

            // 验证文章ID和内容
            if (!id || !content) {
                return res.status(400).json({
                    success: false,
                    message: '文章ID和内容不能为空'
                });
            }

            // 检查文章是否存在且作者匹配
            db.get(
                'SELECT * FROM posts WHERE id = ? AND author = ?',
                [id, author],
                async (err, post) => {
                    if (err) {
                        console.error('查询文章失败:', err);
                        return res.status(500).json({
                            success: false,
                            message: '更新文章失败',
                            error: process.env.NODE_ENV === 'development' ? err.message : undefined
                        });
                    }

                    if (!post) {
                        return res.status(404).json({
                            success: false,
                            message: '文章不存在或无权操作'
                        });
                    }

                    // 如果没有提供标签或标签为空数组，使用AI提取
                    let tags = providedTags;
                    if (!tags || !Array.isArray(tags) || tags.length === 0) {
                        console.log('使用AI提取文章标签...');
                        tags = await AIService.extractTagsFromContent(content);
                        console.log('AI提取的标签:', tags);
                    }

                    // 更新文章
                    db.run(
                        'UPDATE posts SET content = ?, images = ?, tags = ? WHERE id = ?',
                        [content, JSON.stringify(images || []), JSON.stringify(tags), id],
                        function(err) {
                            if (err) {
                                console.error('更新文章失败:', err);
                                return res.status(500).json({
                                    success: false,
                                    message: '更新文章失败',
                                    error: process.env.NODE_ENV === 'development' ? err.message : undefined
                                });
                            }

                            res.json({
                                success: true,
                                data: {
                                    id,
                                    author,
                                    content,
                                    images: images || [],
                                    tags,
                                    created_at: post.created_at
                                },
                                message: '文章更新成功'
                            });
                        }
                    );
                }
            );
        } catch (error) {
            console.error('更新文章时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // 获取文章详情 - 添加标签和相似文章推荐和相关话题推荐
    static async getPostDetail(req, res) {
        try {
            const { id } = req.params;

            // 查询文章详情
            db.get(
                'SELECT * FROM posts WHERE id = ?',
                [id],
                async (err, post) => {
                    if (err) {
                        console.error('获取文章详情失败:', err);
                        return res.status(500).json({
                            success: false,
                            message: '获取文章详情失败',
                            error: process.env.NODE_ENV === 'development' ? err.message : undefined
                        });
                    }

                    if (!post) {
                        return res.status(404).json({
                            success: false,
                            message: '文章不存在'
                        });
                    }

                    // 解析文章数据
                    let images = [];
                    let tags = [];
                    try {
                        images = post.images ? JSON.parse(post.images) : [];
                        tags = post.tags ? JSON.parse(post.tags) : [];
                    } catch (parseError) {
                        console.error('解析文章数据失败:', parseError);
                    }

                    // 使用AI生成相关话题
                    console.log('使用AI生成相关话题...');
                    const relatedTopics = await AIService.generateRelatedTopics(post.content);
                    console.log('AI生成的相关话题:', relatedTopics);

                    // 查询相似文章（基于标签匹配）
                    const similarPosts = await new Promise((resolve, reject) => {
                        db.all(
                            'SELECT id, author, content, images, tags, created_at FROM posts WHERE id != ? ORDER BY created_at DESC',
                            [id],
                            (err, allPosts) => {
                                if (err) {
                                    reject(err);
                                    return;
                                }

                                // 计算相似文章
                                const similar = allPosts
                                    .map(postItem => {
                                        try {
                                            const postItemTags = postItem.tags ? JSON.parse(postItem.tags) : [];
                                            // 计算标签匹配数量
                                            const commonTags = postItemTags.filter(tag => tags.includes(tag));
                                            return {
                                                ...postItem,
                                                images: postItem.images ? JSON.parse(postItem.images) : [],
                                                tags: postItemTags,
                                                similarity: commonTags.length
                                            };
                                        } catch (e) {
                                            return {
                                                ...postItem,
                                                images: [],
                                                tags: [],
                                                similarity: 0
                                            };
                                        }
                                    })
                                    .filter(postWithSimilarity => postWithSimilarity.similarity > 0)
                                    .sort((a, b) => b.similarity - a.similarity)
                                    .slice(0, 5); // 最多返回5篇相似文章

                                resolve(similar);
                            }
                        );
                    });

                    const postData = {
                        id: post.id,
                        author: post.author,
                        content: post.content,
                        images,
                        tags,
                        created_at: post.created_at,
                        similar_posts: similarPosts,// 添加相似文章数据
                        related_topics: relatedTopics // 添加相关话题数据
                    };

                    res.json({
                        success: true,
                        data: postData
                    });
                }
            );
        } catch (error) {
            console.error('获取文章详情时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // 获取文章列表 - 添加标签支持
    static async getPosts(req, res) {
        try {
            const { page = 1, limit = 10, tag } = req.query;
            const offset = (page - 1) * limit;

            let query = 'SELECT * FROM posts';
            let params = [];

            // 如果指定了标签过滤
            if (tag) {
                query += ' WHERE tags LIKE ?';
                params.push(`%${tag}%`);
            }

            query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), offset);

            // 添加日志记录查询
            console.log('获取文章列表查询:', query);
            console.log('查询参数:', params);

            db.all(query, params, (err, posts) => {
                if (err) {
                    console.error('获取文章列表失败:', err);
                    return res.status(500).json({
                        success: false,
                        message: '获取文章列表失败',
                        error: process.env.NODE_ENV === 'development' ? err.message : undefined
                    });
                }

                console.log('获取到的文章数量:', posts.length);

                // 解析文章数据
                const parsedPosts = posts.map(post => {
                    let images = [];
                    let tags = [];
                    try {
                        images = post.images ? JSON.parse(post.images) : [];
                        tags = post.tags ? JSON.parse(post.tags) : [];
                    } catch (parseError) {
                        console.error('解析文章数据失败:', parseError);
                        console.error('出错的文章ID:', post.id);
                    }
                    return {
                        id: post.id,
                        author: post.author,
                        content: post.content,
                        images,
                        tags,
                        created_at: post.created_at
                    };
                });

                // 获取总数用于分页
                let countQuery = 'SELECT COUNT(*) AS count FROM posts';
                let countParams = [];
                if (tag) {
                    countQuery += ' WHERE tags LIKE ?';
                    countParams.push(`%${tag}%`);
                }

                db.get(countQuery, countParams, (countErr, countResult) => {
                    if (countErr) {
                        console.error('获取文章总数失败:', countErr);
                        return res.status(500).json({
                            success: false,
                            message: '获取文章列表失败',
                            error: process.env.NODE_ENV === 'development' ? countErr.message : undefined
                        });
                    }

                    res.json({
                        success: true,
                        data: {
                            posts: parsedPosts,
                            pagination: {
                                currentPage: parseInt(page),
                                pageSize: parseInt(limit),
                                totalCount: countResult ? countResult.count : 0,
                                totalPages: Math.ceil((countResult ? countResult.count : 0) / limit)
                            }
                        }
                    });
                });
            });
        } catch (error) {
            console.error('获取文章列表时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // 获取热门标签
    static async getPopularTags(req, res) {
        try {
            db.all('SELECT tags FROM posts WHERE tags IS NOT NULL', [], (err, posts) => {
                if (err) {
                    console.error('获取热门标签失败:', err);
                    return res.status(500).json({
                        success: false,
                        message: '获取热门标签失败',
                        error: process.env.NODE_ENV === 'development' ? err.message : undefined
                    });
                }

                // 统计所有标签的出现频率
                const tagCounts = {};
                posts.forEach(post => {
                    try {
                        if (post.tags) {
                            const tags = JSON.parse(post.tags);
                            tags.forEach(tag => {
                                tagCounts[tag] = (tagCounts[tag] || 0) + 1;
                            });
                        }
                    } catch (e) {
                        console.error('解析标签失败:', e);
                    }
                });

                // 转换为数组并排序
                const sortedTags = Object.entries(tagCounts)
                    .map(([tag, count]) => ({ tag, count }))
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 10); // 只返回前10个热门标签

                res.json({
                    success: true,
                    data: sortedTags
                });
            });
        } catch (error) {
            console.error('获取热门标签时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }
}

module.exports = PostController;