/** Everything published from this platform, newest first. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/registry"));
