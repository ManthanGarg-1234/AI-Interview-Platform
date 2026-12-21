declare global {
  namespace Express {
    interface AuthenticatedUser {
      _id: import('mongoose').Types.ObjectId;
      id: string;
      role: string;
      name?: string;
      languagePreferences?: {
        interviewLanguage?: string;
        explanationLanguage?: string;
      };
    }

    interface Request {
      id?: string;
      user: AuthenticatedUser;
      admin: AuthenticatedUser;
    }
  }
}

export {};

declare module 'node:http' {
  interface IncomingMessage {
    id?: string;
  }
}
