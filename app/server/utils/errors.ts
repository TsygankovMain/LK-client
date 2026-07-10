export function badRequest(message: string) { return createError({ statusCode: 400, statusMessage: message }) }
export function unauthorized(message = 'Не авторизован') { return createError({ statusCode: 401, statusMessage: message }) }
export function forbidden(message = 'Нет доступа') { return createError({ statusCode: 403, statusMessage: message }) }
