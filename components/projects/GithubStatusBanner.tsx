const ERROR_MESSAGES: Record<string, string> = {
  missing_params: "GitHub returned an incomplete response. Please try again.",
  invalid_state:
    "This connection link is invalid or has expired. Please reconnect.",
  no_repos:
    "No repository was authorized. Grant access to at least one repository.",
  github_auth_failed:
    "GitHub could not authorize the installation. Please try again.",
  unknown_error: "Something went wrong while connecting GitHub.",
};

export type GithubBannerStatus = "connected" | "error";

export function GithubStatusBanner({
  status,
  errorCode,
}: {
  status?: GithubBannerStatus;
  errorCode?: string;
}) {
  if (!status) {
    return null;
  }

  if (status === "connected") {
    return (
      <div
        role="status"
        className="border border-neutral-900 bg-white px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] text-neutral-900"
      >
        GitHub connected
      </div>
    );
  }

  const message =
    (errorCode ? ERROR_MESSAGES[errorCode] : undefined) ??
    ERROR_MESSAGES.unknown_error;

  return (
    <div
      role="alert"
      className="border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
    >
      {message}
    </div>
  );
}
