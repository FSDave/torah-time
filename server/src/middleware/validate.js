import { HttpError } from '../utils/http.js';

/**
 * Validates req.body / req.query / req.params against zod schemas and
 * replaces them with the parsed (coerced, defaulted) values.
 *   router.post('/', validate({ body: schema }), handler)
 */
export function validate(schemas) {
  return (req, _res, next) => {
    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map(i => ({ field: i.path.join('.') || part, message: i.message }));
        return next(HttpError.badRequest(details[0]?.message || 'Invalid input', details));
      }
      // req.query is a getter in Express 5; define it so this works on 4 and 5
      Object.defineProperty(req, part, { value: result.data, writable: true, configurable: true, enumerable: true });
    }
    next();
  };
}
