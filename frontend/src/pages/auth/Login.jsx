import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import { homePath, useAuthStore } from '../../store/authStore.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, loading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => clearError, [clearError]);

  const submit = async (e) => {
    e.preventDefault();
    const user = await login(email.trim(), password);
    if (user) navigate(homePath(user), { replace: true });
  };

  return (
    <AuthLayout
      title="Sign in"
      description="Use the email and password you registered with."
      footer={<>New student? <Link to="/register" className="font-semibold text-brand hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p className="rounded-lg bg-bad/10 p-3 text-sm text-bad" role="alert">{error}</p>}
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!email || !password}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
