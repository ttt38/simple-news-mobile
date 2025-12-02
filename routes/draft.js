const express = require('express');
const DraftController = require('../controllers/draftController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// 所有草稿路由都需要认证
router.use(authenticate);

// 创建或更新草稿 - 支持PUT更新现有草稿
router.put('/:id', DraftController.saveDraft);

// 创建新草稿 - POST方式
router.post('/', DraftController.saveDraft);

// 获取用户草稿
router.get('/', DraftController.getDraft);

// 删除草稿
router.delete('/:id', DraftController.deleteDraft);

// 批量保存草稿（用于断网恢复后的同步）
router.post('/batch', DraftController.batchSaveDrafts);

module.exports = router;