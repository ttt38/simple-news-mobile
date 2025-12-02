// pages/Login.js
import React, { useState } from 'react';
import { Form, Input, Button, Toast } from 'antd-mobile';
import { useNavigate, Link } from 'react-router-dom';
import { login } from '../services/auth';

// 开发环境使用模拟数据
//const isDev = process.env.NODE_ENV === 'development';
const loginService = login;

export default function Login() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const result = await loginService(values);
      if (result.success) {
        localStorage.setItem('token', result.token);
        // 保存用户名，用于显示和权限检查
        localStorage.setItem('username', result.user.username);
        Toast.show('登录成功');
        navigate('/');
      }
    } catch (error) {
      Toast.show(error.message || '登录失败');
    } finally {
      setLoading(false);
    }
  };

  return (
      <div className="login-container">
        <h2>登录</h2>
        <Form onFinish={onFinish}>
          <Form.Item name="username" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input placeholder="请输入用户名" />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
            <Input type="password" placeholder="请输入密码" />
          </Form.Item>
          <Button block color="primary" type="submit" loading={loading}>
            登录
          </Button>
        </Form>
        <div className="link-area">
          <Link to="/register">还没有账号？立即注册</Link>
        </div>
      </div>
  );
}