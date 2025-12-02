const db = require('./config/database');

db.get('SELECT COUNT(*) AS count FROM posts', [], (err, result) => {
    if (err) {
        console.error('数据库查询失败:', err);
    } else {
        console.log('数据库连接正常');
        console.log('文章总数:', result.count);
    }
    db.close();
});