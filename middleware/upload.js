const multer = require('multer');
const path = require('path');
const fs = require('fs');

// 确保上传目录存在
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log('创建上传目录:', uploadDir);
}

// 清理文件名中的特殊字符和编码问题
function sanitizeFilename(filename) {
    try {
        // 处理UTF-8编码问题，尝试解码乱码
        let cleanName = filename;

        // 移除路径分隔符和其他不安全字符
        cleanName = cleanName.replace(/[<>"/\\|?*]/g, '_');

        // 限制文件名长度
        if (cleanName.length > 100) {
            const ext = path.extname(cleanName);
            const nameWithoutExt = path.basename(cleanName, ext);
            cleanName = nameWithoutExt.substring(0, 90) + ext;
        }

        return cleanName;
    } catch (error) {
        console.error('文件名清理失败:', error);
        return 'image_' + Date.now();
    }
}


// 文件过滤器
const fileFilter = (req, file, cb) => {
    console.log('收到文件上传请求:', {
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size || '未知'
    });

    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
        console.log('文件类型验证通过:', file.mimetype);
    } else {
        console.error('文件类型验证失败:', file.mimetype);
        cb(new Error('只支持图片文件'), false);
    }
};


const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            console.log('准备保存文件到目录:', uploadDir);
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => {
            try {
                console.log('处理文件名:', file.originalname);

                // 获取文件扩展名
                const ext = path.extname(file.originalname).toLowerCase();
                // 生成安全的文件名
                const timestamp = Date.now();
                const random = Math.round(Math.random() * 1E9);

                // 不使用原始文件名，避免编码问题
                const newFilename = `image-${timestamp}-${random}${ext || '.png'}`;

                console.log('生成新文件名:', newFilename);
                cb(null, newFilename);
            } catch (error) {
                console.error('文件名处理错误:', error);
                // 出错时使用简单的备用文件名
                const fallbackName = `image-error-${Date.now()}.png`;
                console.log('使用备用文件名:', fallbackName);
                cb(null, fallbackName);
            }
        }
    }),
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB限制
        files: 1 // 限制单次上传文件数量
    },
    // 增加文件流处理选项
    preservePath: false,
    // 确保文件名编码正确
    encoding: 'utf8'
});



module.exports = upload;