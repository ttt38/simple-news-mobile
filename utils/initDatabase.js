const db = require('../config/database');

console.log('🚀 开始初始化数据库...');

// 验证数据库连接
const verifyDatabaseConnection = () => {
    return new Promise((resolve, reject) => {
        db.get('SELECT 1', [], (err, row) => {
            if (err) {
                console.error('数据库连接验证失败:', err);
                reject(err);
            } else {
                console.log('✅ 数据库连接正常');
                resolve();
            }
        });
    });
};

// 验证表结构
const verifyTables = () => {
    return new Promise((resolve, reject) => {
        // 检查表是否存在
        const checkTables = `
            SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users', 'posts');
        `;

        db.all(checkTables, [], (err, tables) => {
            if (err) {
                console.error('表验证失败:', err);
                reject(err);
                return;
            }

            const tableNames = tables.map(table => table.name);
            const requiredTables = ['users', 'posts'];
            const missingTables = requiredTables.filter(table => !tableNames.includes(table));

            if (missingTables.length > 0) {
                console.warn(`⚠️  缺少以下表: ${missingTables.join(', ')}`);
                console.warn('请确保在database.js中正确创建了所有必要的表');
            } else {
                console.log('✅ 所有必要的表已存在');
            }

            resolve();
        });
    });
};

// 执行初始化
const initializeDatabase = async () => {
    try {
        await verifyDatabaseConnection();
        await verifyTables();

        console.log('\n🎉 数据库初始化完成！');
        console.log('📝 数据库结构已验证');
        console.log('\n🚀 可以启动后端服务了！');

        // 关闭数据库连接
        db.close();
    } catch (error) {
        console.error('❌ 数据库初始化失败:', error);
        // 在出错时也尝试关闭连接
        try {
            db.close();
        } catch (closeError) {
            console.error('关闭数据库连接失败:', closeError);
        }
    }
};

// 启动初始化
initializeDatabase();