import React, { useState } from 'react';
import { Form, Input, Button, Toast } from 'antd-mobile';
import { useNavigate } from 'react-router-dom';
import { register } from '../services/auth';

const registerService = register;

export default function Register() {
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const onFinish = async (values) => {
        if (values.password !== values.confirmPassword) {
            Toast.show('两次输入的密码不一致');
            return;
        }

        setLoading(true);
        try {
            await registerService({
                username: values.username,
                password: values.password
            });
            Toast.show('注册成功，请登录');
            navigate('/login');
        } catch (error) {
            Toast.show(error.message || '注册失败');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="register-container">
            <h2>注册</h2>
            <Form onFinish={onFinish}>
                <Form.Item name="username" rules={[{ required: true, message: '请输入用户名' }]}>
                    <Input placeholder="请输入用户名" />
                </Form.Item>
                <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
                    <Input type="password" placeholder="请输入密码" />
                </Form.Item>
                <Form.Item
                    name="confirmPassword"
                    rules={[{ required: true, message: '请确认密码' }]}
                >
                    <Input type="password" placeholder="请再次输入密码" />
                </Form.Item>
                <Button block color="primary" type="submit" loading={loading}>
                    注册
                </Button>
            </Form>
        </div>
    );
}