import type { NextFunction, Request, RequestHandler, Response } from "express";
import { auth } from "../config/auth.js";

type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;
type UserRole = "admin" | "seller" | "buyer";

declare global {
  namespace Express {
    interface Request {
      authSession?: AuthSession;
    }
  }
}

function toHeaders(headers: Request["headers"]): Headers {
  const result = new Headers();

  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === "string") result.set(key, value);
    if (Array.isArray(value)) result.set(key, value.join(", "));
  }

  return result;
}

async function getSession(request: Request) {
  return auth.api.getSession({ headers: toHeaders(request.headers) });
}

function isUserRole(role: unknown): role is UserRole {
  return role === "admin" || role === "seller" || role === "buyer";
}

export const verifyToken: RequestHandler = async (req, res, next) => {
  try {
    const session = await getSession(req);

    if (!session) {
      res.status(401).json({ message: "Authentication required." });
      return;
    }

    if (session.user.status === "blocked") {
      res.status(403).json({ message: "This account is blocked." });
      return;
    }

    if (!isUserRole(session.user.role)) {
      res.status(403).json({ message: "This account has an unsupported role." });
      return;
    }

    req.authSession = session;
    next();
  } catch (error) {
    next(error);
  }
};

function verifyRole(role: UserRole): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    verifyToken(req, res, () => {
      if (req.authSession?.user.role !== role) {
        res.status(403).json({ message: "You do not have permission to access this resource." });
        return;
      }

      next();
    });
  };
}

export const verifyAdmin = verifyRole("admin");
export const verifySeller = verifyRole("seller");
export const verifyBuyer = verifyRole("buyer");

