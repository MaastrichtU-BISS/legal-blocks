/** What a deposit would contain, before anything is sent. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/preview"));
