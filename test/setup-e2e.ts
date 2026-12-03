// Se ejecuta antes de importar los módulos de la aplicación, por lo que
// `app.module.ts` ya ve el rate limit desactivado al construir sus providers.
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_ENABLED = 'false';
