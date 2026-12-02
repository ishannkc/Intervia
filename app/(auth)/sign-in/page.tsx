import AuthForm from '@/components/AuthForm';
import { redirect } from 'next/navigation';
import { isAuthenticated } from '@/lib/actions/auth.action';

const page = async () => {
  if (await isAuthenticated()) {
    redirect('/');
  }

  return <AuthForm type="sign-in" />;
};

export default page;
