import { Request, RequestHandler } from 'express';
import { handleControllerError } from 'src/utils/error-handler';

export const guard =
    (check: (req: Request) => Promise<void> | void): RequestHandler =>
    async (req, res, next) => {
        try {
            await check(req);
        } catch (error) {
            handleControllerError(error, res);
            return;
        }
        next();
    };
