const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'mobile-h5-secret-key-2024';

const authenticate = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: '访问被拒绝，请提供有效的token'
        });
    }

    const token = authHeader.substring(7);

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: '无效的token'
        });
    }
};

const generateToken = (user) => {
    return jwt.sign(
        {
            id: user.id,
            username: user.username
        },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
};

module.exports = {
    authenticate,
    generateToken
};