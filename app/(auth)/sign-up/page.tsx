import AuthForm from '@/components/AuthForm';
import { redirect } from 'next/navigation';
import { isAuthenticated } from '@/lib/actions/auth.action';
import React from 'react';

const page = async () => {
  if (await isAuthenticated()) {
    redirect('/');
  }

  return <AuthForm type="sign-up" />;
};

export default page;
