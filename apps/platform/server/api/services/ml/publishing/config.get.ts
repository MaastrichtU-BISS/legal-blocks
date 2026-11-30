/** What publishing allows here: the repository, licences, required fields. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/config"));
