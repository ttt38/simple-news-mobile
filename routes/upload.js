const express = require('express');
const UploadController = require('../controllers/uploadController');
const upload = require('../middleware/upload');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// 所有上传路由都需要认证
router.use(authenticate);

// 上传单张图片
router.post('/image', function(req, res, next) {
    upload.single('image')(req, res, function(err) {
        if (err) {
            console.error('上传中间件错误:', err);
            return res.status(400).json({
                success: false,
                message: err.message || '文件上传失败',
                error: process.env.NODE_ENV === 'development' ? err.toString() : undefined
            });
        }
        console.log('上传中间件处理完成，继续下一步');
        next();
    });
}, UploadController.uploadImage);

// 上传多张图片
router.post('/images', function(req, res, next) {
    console.log('开始处理多张图片上传请求');
    upload.array('images', 9)(req, res, function(err) {
        if (err) {
            console.error('上传中间件错误:', err);
            return res.status(400).json({
                success: false,
                message: err.message || '文件上传失败',
                error: process.env.NODE_ENV === 'development' ? err.toString() : undefined
            });
        }
        console.log('上传中间件处理完成，继续下一步');
        next();
    });
}, UploadController.uploadMultipleImages);

module.exports = router;