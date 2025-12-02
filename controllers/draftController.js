const db = require('../config/database');

// 添加防抖功能，避免同一用户短时间内频繁保存
const debounceMap = new Map();

class DraftController {
    // 创建或更新草稿 - 增强版支持富文本和并发保存
    static async saveDraft(req, res) {
        try {
            const userId = req.user.id;
            const { content, images, last_edited_at } = req.body;

            // 验证内容格式
            if (!content && !images?.length) {
                return res.status(400).json({
                    success: false,
                    message: '草稿内容不能为空'
                });
            }

            // 实现防抖逻辑，避免短时间内重复保存
            const debounceKey = `save_draft_${userId}`;
            const currentTimestamp = Date.now();
            const lastSaveTimestamp = debounceMap.get(debounceKey);

            // 如果距离上次保存不到30秒且内容完全相同，返回成功但不执行数据库操作
            if (lastSaveTimestamp && (currentTimestamp - lastSaveTimestamp < 30000)) {
                // 只在开发环境记录这个信息，避免日志过多
                if (process.env.NODE_ENV === 'development') {
                    console.log(`用户 ${userId} 距离上次保存不到30秒，跳过重复保存`);
                }
                return res.json({
                    success: true,
                    message: '距离上次保存时间过短，避免重复操作'
                });
            }

            // 记录保存操作日志 - 只记录实际执行的保存
            console.log(`用户 ${userId} 实际保存草稿，内容长度: ${content?.length || 0} 字符`);

            // 更新最后保存时间
            debounceMap.set(debounceKey, currentTimestamp);

            const currentTime = new Date().toISOString();

            db.get(
                'SELECT id, last_saved_at, content, images FROM drafts WHERE user_id = ?',
                [userId],
                (err, row) => {
                    if (err) {
                        console.error('查询草稿失败:', err);
                        return res.status(500).json({
                            success: false,
                            message: '保存草稿失败',
                            error: process.env.NODE_ENV === 'development' ? err.message : undefined
                        });
                    }

                    // 检查内容是否有变化，如果没有变化则不需要更新
                    let contentHasChanged = true;
                    let storedImages = []; // 移到更外层，确保在所有需要的地方都可访问

                    if (row) {
                        try {
                            storedImages = row.images ? JSON.parse(row.images) : [];
                        } catch (e) {
                            storedImages = [];
                        }

                        // 比较内容和图片是否完全相同
                        const imagesEqual = JSON.stringify(images || []) === JSON.stringify(storedImages);
                        const contentEqual = (content || '') === (row.content || '');
                        contentHasChanged = !(contentEqual && imagesEqual);
                    }

                    // 如果内容没有变化且是更新操作，直接返回成功
                    if (row && !contentHasChanged) {
                        return res.json({
                            success: true,
                            data: {
                                id: row.id,
                                content: row.content || '',
                                images: storedImages,
                                last_saved_at: row.last_saved_at
                            },
                            message: '草稿内容未变更'
                        });
                    }

                    const queryParams = [
                        content || '',
                        JSON.stringify(images || []),
                        currentTime,
                        userId
                    ];

                    let query;

                    if (row) {
                        // 检查是否需要更新（基于最后编辑时间）
                        if (last_edited_at && row.last_saved_at &&
                            new Date(last_edited_at) <= new Date(row.last_saved_at)) {
                            return res.json({
                                success: true,
                                data: {
                                    id: row.id,
                                    content: row.content || '',
                                    images: storedImages,
                                    last_saved_at: row.last_saved_at
                                },
                                message: '草稿已是最新版本'
                            });
                        }

                        // 更新现有草稿
                        query = 'UPDATE drafts SET content = ?, images = ?, last_saved_at = ? WHERE user_id = ?';
                    } else {
                        // 创建新草稿
                        query = 'INSERT INTO drafts (content, images, last_saved_at, user_id) VALUES (?, ?, ?, ?)';
                    }

                    db.run(query, queryParams, function(err) {
                        if (err) {
                            console.error(row ? '更新草稿失败:' : '创建草稿失败:', err);
                            return res.status(500).json({
                                success: false,
                                message: '保存草稿失败',
                                error: process.env.NODE_ENV === 'development' ? err.message : undefined
                            });
                        }

                        // 返回保存结果
                        res.json({
                            success: true,
                            data: {
                                id: row ? row.id : this.lastID,
                                content: content || '',
                                images: images || [],
                                last_saved_at: currentTime
                            },
                            message: row ? '草稿已更新' : '草稿已保存'
                        });
                    });
                }
            );
        } catch (error) {
            console.error('保存草稿时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // 获取用户草稿 - 增强版支持版本控制
    static async getDraft(req, res) {
        try {
            const userId = req.user.id;
            const { version } = req.query;

            db.get(
                'SELECT id, content, images, last_saved_at, created_at FROM drafts WHERE user_id = ?',
                [userId],
                (err, row) => {
                    if (err) {
                        console.error('获取草稿失败:', err);
                        return res.status(500).json({
                            success: false,
                            message: '获取草稿失败',
                            error: process.env.NODE_ENV === 'development' ? err.message : undefined
                        });
                    }

                    if (row) {
                        // 解析images字段，增加错误处理
                        let images = [];
                        try {
                            images = row.images ? JSON.parse(row.images) : [];
                        } catch (parseError) {
                            console.error('解析图片数据失败:', parseError);
                            images = [];
                        }

                        // 添加版本信息
                        const responseData = {
                            id: row.id,
                            content: row.content || '',
                            images,
                            last_saved_at: row.last_saved_at,
                            created_at: row.created_at,
                            version: Date.parse(row.last_saved_at).toString() // 使用时间戳作为版本标识
                        };

                        // 如果客户端请求特定版本，返回版本信息
                        if (version && version !== responseData.version) {
                            responseData.is_outdated = true;
                        }

                        res.json({
                            success: true,
                            data: responseData
                        });
                    } else {
                        // 没有草稿时返回空数据，但包含版本信息
                        res.json({
                            success: true,
                            data: {
                                id: null,
                                content: '',
                                images: [],
                                last_saved_at: null,
                                created_at: null,
                                version: '0'
                            }
                        });
                    }
                }
            );
        } catch (error) {
            console.error('获取草稿时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // 删除草稿
    static async deleteDraft(req, res) {
        try {
            const userId = req.user.id;
            const draftId = req.params.id;

            // 验证草稿ID
            if (!draftId) {
                return res.status(400).json({
                    success: false,
                    message: '草稿ID不能为空'
                });
            }

            db.run(
                'DELETE FROM drafts WHERE id = ? AND user_id = ?',
                [draftId, userId],
                function(err) {
                    if (err) {
                        console.error('删除草稿失败:', err);
                        return res.status(500).json({
                            success: false,
                            message: '删除草稿失败',
                            error: process.env.NODE_ENV === 'development' ? err.message : undefined
                        });
                    }

                    if (this.changes === 0) {
                        return res.status(404).json({
                            success: false,
                            message: '草稿不存在或无权操作'
                        });
                    }

                    // 删除草稿后清除防抖记录
                    const debounceKey = `save_draft_${userId}`;
                    debounceMap.delete(debounceKey);

                    res.json({
                        success: true,
                        message: '草稿已删除'
                    });
                }
            );
        } catch (error) {
            console.error('删除草稿时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // 批量保存草稿（用于断网恢复后的同步）
    static async batchSaveDrafts(req, res) {
        try {
            const userId = req.user.id;
            const { drafts } = req.body;

            if (!Array.isArray(drafts) || drafts.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: '请提供有效的草稿数据列表'
                });
            }

            const results = [];
            let allSuccessful = true;
            let completedQueries = 0;

            // 处理每个草稿
            drafts.forEach((draft) => {
                const { content, images } = draft;
                const currentTime = new Date().toISOString();

                db.get(
                    'SELECT id FROM drafts WHERE user_id = ?',
                    [userId],
                    (err, row) => {
                        if (err) {
                            console.error('批量保存查询草稿失败:', err);
                            results.push({ success: false, error: err.message });
                            allSuccessful = false;

                            completedQueries++;
                            if (completedQueries === drafts.length) {
                                res.json({
                                    success: allSuccessful,
                                    results,
                                    message: allSuccessful ? '所有草稿已同步' : '部分草稿同步失败'
                                });
                            }
                            return;
                        }

                        const query = row
                            ? 'UPDATE drafts SET content = ?, images = ?, last_saved_at = ? WHERE user_id = ?'
                            : 'INSERT INTO drafts (content, images, last_saved_at, user_id) VALUES (?, ?, ?, ?)';

                        db.run(
                            query,
                            [content || '', JSON.stringify(images || []), currentTime, userId],
                            function(err) {
                                if (err) {
                                    console.error('批量保存草稿失败:', err);
                                    results.push({ success: false, error: err.message });
                                    allSuccessful = false;
                                } else {
                                    // 批量保存成功后，更新防抖记录
                                    const debounceKey = `save_draft_${userId}`;
                                    debounceMap.set(debounceKey, Date.now());

                                    results.push({
                                        success: true,
                                        id: row ? row.id : this.lastID,
                                        last_saved_at: currentTime
                                    });
                                }

                                completedQueries++;
                                if (completedQueries === drafts.length) {
                                    res.json({
                                        success: allSuccessful,
                                        results,
                                        message: allSuccessful ? '所有草稿已同步' : '部分草稿同步失败'
                                    });
                                }
                            }
                        );
                    }
                );
            });
        } catch (error) {
            console.error('批量保存草稿时发生错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器内部错误',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }
}

module.exports = DraftController;