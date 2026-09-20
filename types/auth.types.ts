export type AuthMode = "login" | "signup";

export type SignupInput = {
  email: string;
  password: string;
  full_name: string;
  username: string;
  bio: string | null;
  profile_picture_url: string | null;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type UpdateCurrentUserInput = {
  full_name?: string;
  username?: string;
  bio?: string | null;
  profile_picture_url?: string | null;
};

export type User = {
  id: string;
  email: string;
  full_name: string | null;
  username: string | null;
  bio: string | null;
  profile_picture_url: string | null;
  created_at: string;
};

export type UserProfile = Omit<User, "created_at">;

export type TokenPair = {
  access_token: string;
  refresh_token: string;
};

export type RefreshResult = {
  access_token: string;
  refresh_token?: string;
};

export type AuthResponse = TokenPair & {
  user: User;
};

export type AccessTokenPayload = {
  sub: string;
  email: string;
};
