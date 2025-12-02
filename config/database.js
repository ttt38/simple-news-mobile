const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('数据库连接失败:', err.message);
    } else {
        console.log('✅ 成功连接到 SQLite 数据库');
    }
});

// 初始化数据库表
db.serialize(() => {
    // 用户表
    db.run(`CREATE TABLE IF NOT EXISTS users (
                                                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                 username VARCHAR(50) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

    // 文章表 - 添加tags字段
    db.run(`CREATE TABLE IF NOT EXISTS posts (
                                                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                 author VARCHAR(50) NOT NULL,
        content TEXT NOT NULL,
        images TEXT,
        tags TEXT,  -- 新增字段，存储JSON格式的标签数组
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

    // 如果posts表已存在但没有tags字段，则添加该字段
    // 使用db.all()而不是db.run()来获取列信息
    db.all(`PRAGMA table_info(posts)`, (err, columns) => {
        if (!err && columns) { // 添加columns是否存在的检查
            const hasTagsColumn = columns.some(col => col.name === 'tags');
            if (!hasTagsColumn) {
                db.run(`ALTER TABLE posts ADD COLUMN tags TEXT`, (alterErr) => {
                    if (alterErr) {
                        console.log('posts表可能已经包含tags字段或不支持ALTER TABLE:', alterErr.message);
                    } else {
                        console.log('✅ 成功为posts表添加tags字段');
                    }
                });
            }
        } else {
            console.log('获取posts表结构失败或不支持该操作:', err ? err.message : '未知错误');
        }
    });

    // 草稿表
    db.run(`CREATE TABLE IF NOT EXISTS drafts (
                                                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                  user_id INTEGER NOT NULL,
                                                  content TEXT,
                                                  images TEXT,
                                                  last_saved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                                                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                                                  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`);

    console.log('✅ 数据库表初始化完成');
});

module.exports = db;