import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import { useAuthStore } from '../../store/authStore.js';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [touched, setTouched] = useState(false);
  const { register, loading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => clearError, [clearError]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const errors = {
    name: !form.name.trim() && 'Enter your full name.',
    email: !/^\S+@\S+\.\S+$/.test(form.email) && 'Enter a valid email address.',
    password: form.password.length < 8 && 'Use at least 8 characters.',
    confirm: form.confirm !== form.password && 'Passwords do not match.',
  };
  const valid = !Object.values(errors).some(Boolean);

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    const user = await register(form.name.trim(), form.email.trim(), form.password);
    if (user) navigate('/student/enroll', { replace: true });
  };

  const err = (key) => (touched ? errors[key] || undefined : undefined);

  return (
    <AuthLayout
      title="Create your student account"
      description="Next, you'll register your face so you can be verified at exam time."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand hover:underline">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p className="rounded-lg bg-bad/10 p-3 text-sm text-bad" role="alert">{error}</p>}
        <Field label="Full name" autoComplete="name" value={form.name} onChange={set('name')} error={err('name')} />
        <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={err('email')} />
        <Field label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} hint="At least 8 characters." error={err('password')} />
        <Field label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={err('confirm')} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
