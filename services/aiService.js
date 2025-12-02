const axios = require('axios');

try {
    require('dotenv').config();
} catch (error) {
    console.warn('dotenv模块未安装，将使用默认配置');
}


class AIService {
    // 从文章内容提取标签
    static async extractTagsFromContent(content) {
        try {
            // 火山方舟模型配置
            const VOLC_API_KEY = process.env.VOLC_API_KEY || '';
            const VOLC_API_ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';

            // 如果没有配置API密钥，使用模拟数据
            if (!VOLC_API_KEY) {
                console.warn('未配置VOLC_API_KEY，使用模拟标签数据');
                return ['技术', '分享', '讨论', '创新'];
            }

            // 去除HTML标签
            const plainText = this.stripHtmlTags(content).substring(0, 1000);

            // 准备发送给模型的消息
            const messages = [
                {
                    role: 'system',
                    content: '你是一个专业的内容标签提取助手。请根据提供的文章内容，提取3-5个最相关的标签。标签应该简洁、明确，能够准确反映文章主题。请只返回标签，用英文逗号分隔，不要添加任何其他文本。'
                },
                {
                    role: 'user',
                    content: `内容: ${plainText}...\n\n请提取3-5个标签:`
                }
            ];

            // 调用火山方舟模型（使用OpenAI SDK风格）
            const response = await axios.post(VOLC_API_ENDPOINT, {
                model: 'volc-gpt-4',
                messages,
                temperature: 0.3,
                max_tokens: 100
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${VOLC_API_KEY}`
                }
            });

            // 处理模型返回的标签
            const tagText = response.data.choices[0]?.message?.content || '';
            const tags = tagText.split(',').map(tag => tag.trim()).filter(Boolean);

            // 确保返回3-4个标签
            if (tags.length < 3) {
                const commonTags = [ '分享', '讨论'];
                commonTags.forEach(tag => {
                    if (!tags.includes(tag) && tags.length < 5) {
                        tags.push(tag);
                    }
                });
            }

            return tags.slice(0, 5);
        } catch (error) {
            console.error('提取标签失败:', error.message || error);
            // 失败时返回默认标签
            return [];
        }
    }

    // 根据文章内容生成相关话题
    static async generateRelatedTopics(content) {
        try {
            // 火山方舟模型配置
            const VOLC_API_KEY = process.env.VOLC_API_KEY || '';
            const VOLC_API_ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';

            // 去除HTML标签
            const plainText = this.stripHtmlTags(content).substring(0, 1000);

            // 准备发送给模型的消息
            const messages = [
                {
                    role: 'system',
                    content: '你是一个专业的话题推荐助手。请根据提供的文章内容，生成4-6个相关的讨论话题。每个话题包含标题(title)和简短描述(description)。请以JSON格式返回，格式为[{"title":"话题1","description":"描述1"},{"title":"话题2","description":"描述2"}]。'
                },
                {
                    role: 'user',
                    content: `文章内容: ${plainText}...\n\n请生成相关的讨论话题:`
                }
            ];

            // 调用火山方舟模型
            const response = await axios.post(VOLC_API_ENDPOINT, {
                model: 'volc-gpt-4',
                messages,
                temperature: 0.5,
                max_tokens: 300,
                response_format: { type: 'json_object' }
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${VOLC_API_KEY}`
                }
            });

            // 解析模型返回的JSON数据
            const topicsJson = response.data.choices[0]?.message?.content || '';
            let topics = [];
            try {
                topics = JSON.parse(topicsJson);
                // 确保返回的是数组
                if (!Array.isArray(topics)) {
                    console.error('返回数据不是数组格式');
                }
            } catch (parseError) {
                console.error('解析话题JSON失败:', parseError);
                // 失败时返回模拟数据
                return [
                    { title: '相关讨论', description: '参与这个主题的讨论' },
                    { title: '经验分享', description: '分享你的相关经验' }
                ];
            }

            // 过滤和格式化话题数据
            const filteredTopics = topics
                .filter(topic => topic && topic.title && topic.description)
                .map(topic => ({
                    title: topic.title.trim(),
                    description: topic.description.trim()
                }))
                .slice(0, 6); // 最多返回6个话题

            return filteredTopics.length > 0 ? filteredTopics : [
                { title: '话题讨论', description: '参与相关讨论' }
            ];
        } catch (error) {
            console.error('生成相关话题失败:', error.message || error);
            // 失败时返回默认话题
            return [
                { title: '相关讨论', description: '参与这个主题的讨论' }
            ];
        }
    }


    // 辅助函数：去除HTML标签
    static stripHtmlTags(html) {
        return html.replace(/<[^>]*>/g, '');
    }
}

module.exports = AIService;