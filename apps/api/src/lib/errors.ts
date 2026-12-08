export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) =>
  new AppError(400, message, fields);

export const unauthorized = (message = "Please sign in to continue") => new AppError(401, message);

export const notFound = (message = "Not found") => new AppError(404, message);

export const conflict = (message: string) => new AppError(409, message);
