const schemas = require('../utils/validators');

/**
 * Express middleware that validates req.body against a Joi schema.
 * On failure, returns 422 with field-level error details.
 */
const validate = (schemaName) => (req, res, next) => {
  const schema = schemas[schemaName];
  if (!schema) return next(); // no schema defined = pass through

  const { error, value } = schema.validate(req.body, {
    abortEarly: false,     // return all errors, not just first
    stripUnknown: true,    // remove fields not in schema
    convert: true,         // coerce types (string '5' -> number 5)
  });

  if (error) {
    const details = error.details.map(d => ({
      field: d.path.join('.'),
      message: d.message.replace(/['"]/g, ''),
    }));
    return res.status(422).json({ error: 'Validation failed', details });
  }

  req.body = value; // replace with sanitized/coerced value
  next();
};

module.exports = validate;
