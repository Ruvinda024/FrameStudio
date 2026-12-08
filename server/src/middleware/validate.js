import { validationResult } from 'express-validator';
import { ApiError } from '../utils/ApiError.js';

export function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(
      new ApiError(
        422,
        'Validation failed. Please review the highlighted fields.',
        result.array().map((item) => ({
          field: item.path,
          message: item.msg,
        }))
      )
    );
  }
  return next();
}
