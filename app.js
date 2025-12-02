const express = require('express');
const cors = require('cors');
const path = require('path');

// 导入数据库配置
require('./config/database');

// 导入路由
const authRoutes = require('./routes/auth');
const postRoutes = require('./routes/posts');
const uploadRoutes = require('./routes/upload');
const draftRoutes = require('./routes/draft'); // 新增草稿路由

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 路由
app.use('/auth', authRoutes);
app.use('/posts', postRoutes);
app.use('/upload', uploadRoutes);
app.use('/drafts', draftRoutes); // 新增草稿路由映射

// 健康检查
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        service: 'Simple News Backend'
    });
});

// 404 处理
app.use(function(req, res) {
    res.status(404).json({
        success: false,
        message: '接口不存在'
    });
});

// 错误处理
app.use(function(err, req, res, _next) {  // 将next改为_next表示故意未使用
    console.error('服务器错误:', err);
    res.status(500).json({
        success: false,
        message: '服务器内部错误'
    });
    // 不需要调用next()，因为这是最终的错误处理
});

app.listen(PORT, () => {
    console.log(`🚀 服务器运行在端口 ${PORT}`);
    console.log(`📱 API地址: http://localhost:${PORT}`);
});

module.exports = app;