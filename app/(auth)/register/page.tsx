import { AuthForm } from "@/components/auth/AuthForm";

export const metadata = {
  title: "Sign up · Side projects",
  description: "Create your Side projects account.",
};

export default function RegisterPage() {
  return <AuthForm mode="signup" />;
}
