import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";

type Handler<Args extends unknown[]> = (
  ...args: Args
) => Response | Promise<Response>;

export function withErrorHandling<Args extends unknown[]>(
  handler: Handler<Args>,
): Handler<Args> {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      unstable_rethrow(error);

      if (error instanceof AppError) {
        return NextResponse.json(
          {
            error: {
              title: error.title,
              status: error.status,
              message: error.message,
              origin: error.origin,
            },
          },
          { status: error.status },
        );
      }

      console.error(error);
      return NextResponse.json(
        {
          error: {
            title: "Internal Server Error",
            status: 500,
            message: "Something went wrong.",
            origin: "server",
          },
        },
        { status: 500 },
      );
    }
  };
}
