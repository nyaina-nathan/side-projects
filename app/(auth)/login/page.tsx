import { AuthForm } from "@/components/auth/AuthForm";

export const metadata = {
  title: "Log in · Side projects",
  description: "Log in to your Side projects account.",
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
