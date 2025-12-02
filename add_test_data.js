// 创建一个添加测试数据的脚本 add_test_data.js
const db = require('./config/database');

// 添加测试文章
db.run(
    'INSERT INTO posts (author, content, images, tags) VALUES (?, ?, ?, ?)',
    ['test_user', '这是一篇测试文章内容', JSON.stringify([]), JSON.stringify(['测试', '技术', '新闻'])],
    function(err) {
        if (err) {
            console.error('添加测试文章失败:', err);
        } else {
            console.log('测试文章添加成功，ID:', this.lastID);
        }
        db.close();
    }
);