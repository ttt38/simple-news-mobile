const express = require('express');
const router = express.Router();
const PostController = require('../controllers/postController');
// 修复导入方式，使用解构导入authenticate函数
const { authenticate } = require('../middleware/auth');

// 创建文章
router.post('/', authenticate, PostController.createPost);

// 更新文章
router.put('/:id', authenticate, PostController.updatePost);

// 获取文章详情
router.get('/:id', PostController.getPostDetail);

// 获取文章列表
router.get('/', PostController.getPosts);

// 获取热门标签 - 新增路由
router.get('/tags/popular', PostController.getPopularTags);

module.exports = router;