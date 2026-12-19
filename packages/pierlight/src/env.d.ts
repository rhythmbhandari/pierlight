// Bundlers replace `process.env.NODE_ENV` at build time; this is all we read from it.
declare const process: { env: { NODE_ENV?: string } };
