class UploadController {
    // 上传图片
    static async uploadImage(req, res) {
        try {
            console.log('上传控制器接收到文件:', req.file ? req.file.filename : '无文件');

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: '请选择要上传的图片'
                });
            }

            // 验证文件是否真正存在
            const fs = require('fs');
            const path = require('path');
            const filePath = path.join(__dirname, '../uploads', req.file.filename);

            if (!fs.existsSync(filePath)) {
                console.error('文件保存失败，物理文件不存在:', filePath);
                return res.status(500).json({
                    success: false,
                    message: '文件保存失败'
                });
            }

            // 构建完整的图片访问URL
            const protocol = req.protocol || 'http';
            const host = req.get('host');
            const imageUrl = `${protocol}://${host}/uploads/${req.file.filename}`;

            console.log('图片上传成功，访问URL:', imageUrl);

            res.json({
                success: true,
                data: {
                    url: imageUrl,
                    filename: req.file.filename,
                    mimetype: req.file.mimetype,
                    size: req.file.size
                }
            });

        } catch (error) {
            console.error('图片上传失败:', error);
            res.status(500).json({
                success: false,
                message: '图片上传失败',
                error: error.message
            });
        }
    }


    // 上传多张图片
    static async uploadMultipleImages(req, res) {
        try {
            console.log('上传控制器接收到多张文件:', req.files ? req.files.length : 0);

            if (!req.files || req.files.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: '请选择要上传的图片'
                });
            }

            const protocol = req.protocol || 'http';
            const host = req.get('host');
            const fs = require('fs');
            const path = require('path');

            const uploadedFiles = req.files
                .filter(file => {
                    // 验证每个文件是否真正存在
                    const filePath = path.join(__dirname, '../uploads', file.filename);
                    const exists = fs.existsSync(filePath);
                    if (!exists) {
                        console.error('文件保存失败，物理文件不存在:', filePath);
                    }
                    return exists;
                })
                .map(file => ({
                    url: `${protocol}://${host}/uploads/${file.filename}`,
                    filename: file.filename,
                    mimetype: file.mimetype,
                    size: file.size
                }));

            console.log('多张图片上传成功，有效文件数量:', uploadedFiles.length);

            res.json({
                success: true,
                data: uploadedFiles
            });

        } catch (error) {
            console.error('多张图片上传失败:', error);
            res.status(500).json({
                success: false,
                message: '图片上传失败',
                error: error.message
            });
        }
    }
}

module.exports = UploadController;