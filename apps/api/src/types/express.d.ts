import type { AuthenticatedUser } from '../modules/auth/auth.types';

declare global {
  namespace Express {
    interface Locals {
      requestId: string;
    }

    interface Request {
      /** Set by the authenticate middleware after a valid access token. */
      user?: AuthenticatedUser;
    }
  }
}

export {};
