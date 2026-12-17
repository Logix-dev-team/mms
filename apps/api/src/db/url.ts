/** Read when called, so that .env has been loaded by then. */
export const databaseUrl = () => process.env.DATABASE_URL ?? "postgres://logix:logix@127.0.0.1:5462/logix";
