/**
 * Connects this person's Zenodo account. The token passes through to the ML
 * service, which keeps it encrypted; the platform stores nothing.
 */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/token"));
