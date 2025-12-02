const db = require('../config/database');
const bcrypt = require('bcryptjs');
const { generateToken } = require('../middleware/auth');

class AuthController {
    static async register(req, res) {
        try {
            const { username, password } = req.body;

            // 添加日志记录
            console.log('注册请求 - 用户名:', username);
            console.log('注册请求 - 密码长度:', password ? password.length : 0);

            if (!username || !password) {
                console.log('注册失败 - 用户名或密码为空');
                return res.status(400).json({
                    success: false,
                    message: '用户名和密码不能为空'
                });
            }

            // 使用Promise包装数据库操作，避免回调嵌套
            const userExists = await new Promise((resolve, reject) => {
                db.get('SELECT id FROM users WHERE username = ?', [username], (err, row) => {
                    if (err) {
                        console.error('检查用户是否存在时出错:', err);
                        reject(err);
                    }
                    console.log('检查用户是否存在 - 查询结果:', row);
                    resolve(row !== undefined);
                });
            });

            if (userExists) {
                console.log('注册失败 - 用户已存在:', username);
                return res.status(400).json({
                    success: false,
                    message: '用户名已存在'
                });
            }

            // 创建用户
            console.log('开始哈希密码...');
            const hashedPassword = await bcrypt.hash(password, 10);
            console.log('密码哈希完成 - 哈希长度:', hashedPassword.length);

            const userId = await new Promise((resolve, reject) => {
                db.run(
                    'INSERT INTO users (username, password) VALUES (?, ?)',
                    [username, hashedPassword],
                    function(err) {
                        if (err) {
                            console.error('插入用户时出错:', err);
                            reject(err);
                        }
                        console.log('用户插入成功 - 用户ID:', this.lastID);
                        resolve(this.lastID);
                    }
                );
            });

            // 验证用户是否真的被插入
            await new Promise((resolve, reject) => {
                db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
                    if (err) {
                        console.error('验证用户插入时出错:', err);
                        reject(err);
                    }
                    console.log('验证用户插入 - 查询结果:', row);
                    resolve(row);
                });
            });

            // 确保返回插入的用户信息，方便前端确认注册成功
            console.log('注册成功完成 - 返回用户ID:', userId, '用户名:', username);
            res.status(201).json({
                success: true,
                message: '注册成功',
                user: {
                    id: userId,
                    username: username
                }
            });

        } catch (error) {
            console.error('注册错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器错误'
            });
        }
    }

    static async login(req, res) {
        try {
            const {username, password} = req.body;

            // 添加输入验证日志
            console.log('登录请求 - 用户名:', username);
            console.log('登录请求 - 密码长度:', password ? password.length : 0);

            if (!username || !password) {
                console.log('登录失败 - 用户名或密码为空');
                return res.status(400).json({
                    success: false,
                    message: '用户名和密码不能为空'
                });
            }

            // 使用Promise包装数据库查询
            const user = await new Promise((resolve, reject) => {
                db.get(
                    'SELECT * FROM users WHERE username = ?',
                    [username],
                    (err, row) => {
                        if (err) {
                            console.error('数据库查询错误:', err);
                            reject(err);
                        }
                        console.log('数据库查询结果:', row);
                        resolve(row);
                    }
                );
            });

            if (!user) {
                console.log('登录失败 - 用户不存在:', username);
                return res.status(401).json({
                    success: false,
                    message: '用户名或密码错误'
                });
            }

            // 打印用户信息(注意：不要打印完整密码)
            console.log('找到用户 - ID:', user.id, '密码哈希长度:', user.password ? user.password.length : 0);

            // 验证密码
            const isValid = await bcrypt.compare(password, user.password);
            console.log('密码验证结果:', isValid);

            if (!isValid) {
                console.log('登录失败 - 密码验证失败');
                return res.status(401).json({
                    success: false,
                    message: '用户名或密码错误'
                });
            }

            // 生成token
            const token = generateToken(user);
            console.log('登录成功 - 生成token:', token ? token.substring(0, 20) + '...' : null);

            res.json({
                success: true,
                message: '登录成功',
                token,
                user: {
                    id: user.id,
                    username: user.username
                }
            });

        } catch (error) {
            console.error('登录错误:', error);
            res.status(500).json({
                success: false,
                message: '服务器错误'
            });
        }
    }
}
module.exports = AuthController;